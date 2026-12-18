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

  // creerVisions(canevas, analyse, options) : dessine les visions (hors MilkDrop) au rythme de l'analyseur.
  // `analyse` : un MoteurAudio (Sillage.creerMoteur, dont l'analyse est celle de la brique commune ANALYSE_SON),
  // ou tout objet de même interface.
  // Options : obtenirPreset(), obtenirIntensite(), variation (id de variation par défaut), intensite,
  //   boucle (false : l'appelant appelle dessiner() à chaque image),
  //   taille() → { largeur, hauteur } en px CSS, pour un canevas hors écran (OffscreenCanvas ou canevas détaché :
  //   écran LED du fond de scène, reflet) ; densite : définition (par défaut celle de l'écran, plafonnée).
  // Renvoie { choisir(id), dessiner(), redimensionner(), detruire(), canevas, vision() }.
  // Les visions qui déclarent `lumiere` passent par la chaîne commune (sillage-lumiere.js) : halo, persistance, AgX,
  // fond peint ; les autres dessinent directement en 2D, comme avant.
  // Canevas dans la page : la chaîne dessine dans un calque WebGL posé juste par-dessus (même classe, même place),
  // montré seulement pendant une vision éclairée ; le canevas 2D d'origine garde les autres, sans aucun surcoût.
  // Canevas hors écran (ou hôte qui donne `taille`) : la chaîne prend le canevas lui-même (WebGL 2) et y copie
  // aussi les visions 2D ;
  // `sortie()` rend le canevas qui porte l'image.
  function creerVisions(canvas, analyse, options = {}) {
    const moteur = analyse;
    const boucleAuto = options.boucle !== false;
    const LV = interne.lumiereVisions;
    let idCourant = null;
    let cache = {};
    let dernierPreset = null;
    let arreter = null;
    let imageSuivante = null;
    let redim = null;
    let chaine = undefined; // chaîne de lumière (null : indisponible)
    let calque = null; // canevas WebGL posé par-dessus le canevas de la page
    let calqueVisible = false;
    const normalisation = interne.creerNormalisation ? interne.creerNormalisation() : null;
    const obtenirPreset = options.obtenirPreset ?? (() => trouverPreset(idCourant, options.variation));
    const obtenirIntensite = options.obtenirIntensite ?? (() => options.intensite ?? 0.72);
    const resoudre = (id) => interne.ALIAS_VISIONS?.[id] ?? id;
    function obtenirChaine() {
      if (chaine === undefined) {
        chaine = null;
        if (LV && options.lumiere !== false) {
          try {
            // (un hôte qui fixe lui-même la taille, comme l'écran LED de la scène, garde un seul canevas)
            if (canvas.isConnected && canvas.parentNode && !options.taille && options.calque !== false) {
              calque = canvas.cloneNode(false);
              calque.removeAttribute("id");
              calque.setAttribute("aria-hidden", "true");
              calque.style.pointerEvents = "none";
              calque.style.opacity = "0";
              canvas.after(calque);
              chaine = LV.creer(calque);
              if (!chaine) { calque.remove(); calque = null; }
            } else {
              chaine = LV.creer(canvas);
            }
          } catch (e) {
            console.warn("Sillage : lumière des visions indisponible", e.message);
            chaine = null;
          }
        }
      }
      return chaine;
    }
    // montre le calque éclairé ou le canevas 2D (seulement au changement)
    function montrerCalque(oui) {
      if (!calque || oui === calqueVisible) return;
      calqueVisible = oui;
      calque.style.opacity = oui ? "1" : "0";
      canvas.style.opacity = oui ? "0" : "";
    }
    function demarrer() {
      const lumGl = obtenirChaine();
      const surCalque = !!calque; // sinon, la chaîne (s'il y en a une) occupe le canevas lui-même
      const C = lumGl && !surCalque ? lumGl.ctx2d : canvas.getContext("2d", { alpha: false });
      if (!C) return;
      if (idCourant === "milkdrop") montrerCalque(false);
      if (idCourant !== "milkdrop" && canvas.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        canvas.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 540, easing: "ease-out" });
      }
      let raf = 0;
      let largeur = 0; // px CSS
      let hauteur = 0;
      let densite = 1; // px de canevas par px CSS
      let qualite = 1; // facteur adaptatif (baisse si les images tardent)
      let derniere = 0;
      let lentes = 0;
      let figeT = -1;
      let figeCle = "";
      let figeRevision = -1;
      let temps = 0;
      const planifier = () => {
        if (boucleAuto) raf = requestAnimationFrame(image);
      };
      cache = {};
      chaine?.effacer();
      const mesurer = () => {
        let lw, lh;
        if (options.taille) {
          const t = options.taille();
          lw = t.largeur;
          lh = t.hauteur;
        } else {
          const r = canvas.getBoundingClientRect();
          lw = r.width;
          lh = r.height;
        }
        if (!Number.isFinite(lw)) lw = 0;
        if (!Number.isFinite(lh)) lh = 0;
        const ecran = options.densite ?? Math.min(2, window.devicePixelRatio || 1);
        const d = Math.min(ecran, Math.sqrt(2350000 / Math.max(1, lw * lh))) * qualite;
        const tw = Math.max(1, Math.round(lw));
        const th = Math.max(1, Math.round(lh));
        if (tw !== largeur || th !== hauteur || d !== densite) {
          largeur = tw;
          hauteur = th;
          densite = d;
          if (!lumGl || surCalque) {
            canvas.width = Math.round(largeur * densite);
            canvas.height = Math.round(hauteur * densite);
          }
        }
        // la chaîne fixe elle-même la taille du canevas, de la matière et de l'émission
        const budget = cache[resoudre(idCourant)]?.lumiere?.budget ?? 5e5;
        lumGl?.taille(largeur, hauteur, densite, budget * qualite * qualite);
      };
      C.clearRect(0, 0, C.canvas.width, C.canvas.height);
      const image = () => {
        const maintenant = performance.now();
        const ecart = maintenant - derniere;
        const vivant = moteur.getState().isPlaying || moteur.isMic() || moteur.keysLive();
        // au plus ~60 i/s en lecture (~30 si la qualité a baissé), ~30 i/s à l'arrêt
        if (derniere && ecart < (vivant ? (qualite < 0.68 ? 31 : 14) : 32)) {
          planifier();
          return;
        }
        // qualité adaptative : 15 images lentes de suite → définition × 0,81 ; longtemps rapide → on remonte
        if (derniere && vivant && ecart < 200) {
          lentes = ecart > 39 ? lentes + 1 : Math.max(-120, lentes - 1);
          if (lentes > 14) {
            qualite = Math.max(0.55, qualite * 0.81);
            lentes = 0;
          }
          if (lentes <= -120 && ecart < 19) {
            qualite = Math.min(1, qualite + 0.05);
            lentes = 0;
          }
        }
        derniere = maintenant;
        const cleTaille = canvas.width * 100000 + canvas.height;
        mesurer();
        const preset = obtenirPreset();
        if (preset !== dernierPreset) {
          dernierPreset = preset;
          fixerPresetCourant(preset);
        }
        // à l'arrêt, l'image reste figée tant que rien ne change
        if (
          !vivant &&
          (moteur.currentTime() > 0 || moteur.getState().status === "paused") &&
          figeT === moteur.currentTime() &&
          figeCle === preset.id + obtenirIntensite() &&
          cleTaille === canvas.width * 100000 + canvas.height &&
          figeRevision === moteur.revision
        ) {
          planifier();
          return;
        }
        figeT = moteur.currentTime();
        figeCle = preset.id + obtenirIntensite();
        if (figeRevision !== moteur.revision) {
          figeRevision = moteur.revision;
          cache = {};
          C.clearRect(0, 0, C.canvas.width, C.canvas.height);
          chaine?.effacer();
        }
        const dt = Math.min(0.08, ecart / 1000);
        temps += dt * (preset.look?.speed ?? 1);
        const t0 = performance.now();
        const trame = moteur.sample();
        const t1 = performance.now();
        if (idCourant !== "milkdrop" && largeur > 4 && hauteur > 4) {
          const id = resoudre(idCourant);
          if (!cache[id]) {
            const usine = USINES_VISIONS[id];
            if (usine) {
              cache[id] = usine();
              // visions anciennes passées par la chaîne de lumière (réglages dans la galerie)
              const r = interne.LUMIERE_PAR_VISION?.[id];
              if (r && !cache[id].lumiere) Object.assign(cache[id], { lumiere: r.lumiere, fondPeint: r.fond, toutEmission: r.toutEmission });
            }
          }
          const vision = cache[id];
          if (vision) {
            const pouls = moteur.getBeat();
            const periode = pouls.period || 1;
            const horloge = moteur.clock();
            const dernierTemps = pouls.ref + Math.floor((horloge - pouls.ref) / periode) * periode;
            trame.beat = {
              ...pouls,
              lastBeat: dernierTemps,
              nextBeat: dernierTemps + periode,
              evidence: pouls.confidence,
              deviation: (moteur.onsets.at(-1)?.dev ?? 0) * periode,
            };
            const lum = vision.lumiere ? lumGl : null;
            const reglages = lum ? { ...vision.lumiere, dt } : null;
            let cx = C;
            if (lum) lum.debut(true);
            else if (lumGl && !surCalque) lumGl.debut(false);
            if (surCalque) montrerCalque(!!lum);
            if (lum) {
              cx = lum.ctx;
              // une vision éclairée dessine tout en lumière, sauf si elle déclare dessiner aussi de la matière
              cx.toutEmission = !!vision.toutEmission || !vision.lumiere.matiere;
              cx.fondPeint = false;
            }
            else C.setTransform(densite, 0, 0, densite, 0, 0);
            const o = {
              look: preset.look,
              realTime: horloge,
              ctx: cx,
              w: largeur,
              h: hauteur,
              frame: trame,
              time: temps,
              dt,
              history: moteur.history,
              intensity: obtenirIntensite(),
              preset: obtenirPreset(),
              engine: moteur,
              revision: moteur.revision,
              agc: normalisation ? normalisation.maj(trame, dt) : null,
              lumiere: reglages,
            };
            if (lum && vision.fondPeint) cx.fondPeint = interne.poserFond(o, vision.fondPeint, { derive: 0.04, ancreY: 0.85 });
            if (lum && cx.toutEmission) cx.emission();
            cx.save();
            vision.draw(o);
            cx.restore();
            if (lum) cx.toutEmission = cx.fondPeint = false;
            // variation à mode « teinte » ou « incrustation » : un dégradé de la palette par-dessus
            const mode = lum ? 0 : Math.round(preset.mode) % 3;
            if (mode !== 0) {
              C.save();
              C.globalCompositeOperation = mode === 1 ? "hue" : "overlay";
              C.globalAlpha = mode === 1 ? 0.5 : 0.34;
              const g = C.createLinearGradient(0, 0, 0, hauteur);
              g.addColorStop(0, preset.colors[1]);
              g.addColorStop(0.55, preset.colors[2]);
              g.addColorStop(1, preset.colors[3]);
              C.fillStyle = g;
              C.fillRect(0, 0, largeur, hauteur);
              C.restore();
            }
            if (lum) lum.rendre(reglages);
            else if (lumGl && !surCalque) lumGl.rendreDirect();
          }
        }
        const t2 = performance.now();
        const perf = (window.__perf ??= { sample: 0, draw: 0 });
        perf.sample = perf.sample * 0.9 + (t1 - t0) * 0.1;
        perf.draw = perf.draw * 0.9 + (t2 - t1) * 0.1;
        planifier();
      };
      planifier();
      imageSuivante = image;
      redim = mesurer;
      arreter = () => cancelAnimationFrame(raf);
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
        if (calque) {
          calque.remove();
          canvas.style.opacity = "";
          calque = null;
          chaine = undefined;
          calqueVisible = false;
        }
      },
      vision: () => idCourant,
      canevas: canvas,
      // le canevas qui porte l'image en ce moment (calque éclairé ou canevas 2D), pour un écran LED ou un reflet
      sortie: () => (calque && calqueVisible ? calque : canvas),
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

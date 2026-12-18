/* Sillage — panneau « Lecture intime » : lecture en direct et sur tout le fichier (classes, états, événements). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { Fragment, classes, elem, useEffect, useState } = interne;
  // depuis sillage-icones.js
  const {
    IconeActivity,
    IconeArrowUpRight,
    IconeAudioLines,
    IconeBlend,
    IconeCircleDot,
    IconeDisc3,
    IconeEar,
    IconeMoveUpRight,
    IconeRadar,
    IconeVolume1,
  } = interne;
  // depuis sillage-analyse.js
  const { formaterDuree, formaterFrequence } = interne;
  // depuis sillage-galerie.js
  const { VISIONS } = interne;

  function JaugeFine({ value: i, tone: f = "mint" }) {
    const l =
      f === "ember"
        ? "from-[#ffb27b] to-[#e08b5d]"
        : f === "sand"
          ? "from-[#d9c7a3]/80 to-[#9c8c69]/70"
          : "from-[#a8eacd] to-[#5e9f88]";
    return elem(
      "div",
      {
        className: "h-[3px] w-full overflow-hidden rounded-full bg-white/[0.075]",
      },
      elem("div", {
        className: classes("h-full rounded-full bg-gradient-to-r transition-[width] duration-700", l),
        style: {
          width: `${Math.max(2, Math.min(100, i))}%`,
        },
      }),
    );
  }
  function classeEvenement(i) {
    switch (i) {
      case "attack":
        return "bg-[#ffb27b]";
      case "peak":
        return "bg-[#f2d59f]";
      case "silence":
        return "bg-[#7f887f]";
      case "rupture":
        return "bg-[#a8eacd]";
      default:
        return "bg-[#8ab8c8]";
    }
  }
  function Inspecteur({
    analysis: i,
    analyzing: f,
    progress: l,
    live: s,
    events: m,
    source: r,
    listeningSeconds: b,
    viewId: h,
    onJump: v,
  }) {
    const p = VISIONS.find((E) => E.id === h) ?? VISIONS[0];
    const [A, u] = useState("live");
    useEffect(() => {
      if (r.kind === "mic") {
        u("live");
      }
    }, [r.kind]);
    const c = m.slice(0, 4);
    const o = s?.classes[0];
    const g = i?.classes ?? [];
    const y = g[0];
    return elem(
      "aside",
      {
        className:
          "flex min-h-[520px] flex-col overflow-hidden rounded-[20px] border border-white/[0.07] bg-[#0b0e0c]/92 shadow-[0_18px_60px_-30px_rgba(0,0,0,1)] lg:min-h-0 lg:h-full",
      },
      elem(
        "div",
        {
          className: "flex shrink-0 items-center justify-between border-b border-white/[0.065] px-4 pb-3 pt-4",
        },
        elem(
          "div",
          null,
          elem(
            "p",
            {
              className: "text-[8px] uppercase tracking-[0.23em] text-[#dfe4d7]/32",
            },
            "Sous le son",
          ),
          elem(
            "h2",
            {
              className: "mt-1 font-display text-[19px] tracking-[-0.02em] text-[#f1eee2]",
            },
            "Lecture intime",
          ),
        ),
        elem(
          "div",
          {
            className: "flex rounded-full border border-white/[0.075] bg-black/25 p-0.5",
          },
          elem(
            "button",
            {
              onClick: () => u("live"),
              className: classes(
                "rounded-full px-2.5 py-1 text-[8px] uppercase tracking-[0.15em] transition",
                A === "live" ? "bg-[#eae8dc] text-[#11150f] shadow-sm" : "text-[#dfe4d7]/40 hover:text-[#f1eee2]/75",
              ),
            },
            "Ici",
          ),
          elem(
            "button",
            {
              onClick: () => u("whole"),
              className: classes(
                "rounded-full px-2.5 py-1 text-[8px] uppercase tracking-[0.15em] transition",
                A === "whole" ? "bg-[#eae8dc] text-[#11150f] shadow-sm" : "text-[#dfe4d7]/40 hover:text-[#f1eee2]/75",
              ),
            },
            "Ensemble",
          ),
        ),
      ),
      elem(
        "div",
        {
          className: "editorial-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4",
        },
        A === "live"
          ? elem(
              "div",
              {
                className: "space-y-4",
              },
              elem(
                "div",
                {
                  className: "flex items-center justify-between",
                },
                elem(
                  "div",
                  {
                    className: "flex items-center gap-2 text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/35",
                  },
                  elem("span", {
                    className: classes(
                      "h-1.5 w-1.5 rounded-full",
                      s?.silent ? "bg-[#a9b3a8]/55" : "live-dot bg-[#a8eacd]",
                    ),
                  }),
                  r.kind === "mic" ? "micro ouvert" : r.kind === "demo" ? "démonstration" : "fichier local",
                ),
                elem(
                  "span",
                  {
                    className: "font-mono text-[8px] uppercase tracking-[0.1em] text-[#dfe4d7]/23",
                  },
                  r.kind === "mic" ? formaterDuree(b) : "temps réel",
                ),
              ),
              elem(
                "div",
                null,
                elem(
                  "div",
                  {
                    className: "flex items-end justify-between",
                  },
                  elem(
                    "div",
                    null,
                    elem(
                      "p",
                      {
                        className: "text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/32",
                      },
                      "Niveau maintenant",
                    ),
                    elem(
                      "div",
                      {
                        className: "mt-1 flex items-baseline gap-1.5",
                      },
                      elem(
                        "span",
                        {
                          className: "font-display text-[35px] leading-none tracking-[-0.04em] text-[#f1eee2]",
                        },
                        s?.silent ? "−∞" : (s?.db ?? -60).toFixed(1),
                      ),
                      elem(
                        "span",
                        {
                          className: "text-[9px] uppercase tracking-[0.12em] text-[#dfe4d7]/32",
                        },
                        "dBFS",
                      ),
                    ),
                  ),
                  elem(
                    "div",
                    {
                      className: "pb-1 text-right",
                    },
                    elem(
                      "p",
                      {
                        className: "text-[7px] uppercase tracking-[0.14em] text-[#dfe4d7]/28",
                      },
                      "crête",
                    ),
                    elem(
                      "p",
                      {
                        className: "mt-0.5 font-mono text-[10px] text-[#d9c7a3]/70",
                      },
                      s?.silent ? "—" : `${s?.peakDb.toFixed(1)} dB`,
                    ),
                  ),
                ),
                elem(
                  "div",
                  {
                    className: "relative mt-2.5 h-[5px] overflow-hidden rounded-full bg-white/[0.055]",
                  },
                  elem("div", {
                    className: "absolute inset-y-0 left-0 w-px bg-white/25",
                    style: {
                      left: "14%",
                    },
                  }),
                  elem("div", {
                    className: "absolute inset-y-0 left-0 w-px bg-white/18",
                    style: {
                      left: "45%",
                    },
                  }),
                  elem("div", {
                    className: "absolute inset-y-0 left-0 w-px bg-white/18",
                    style: {
                      left: "76%",
                    },
                  }),
                  elem("div", {
                    className:
                      "absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#8fd7bd] via-[#d9c7a3] to-[#ffb27b] transition-[width] duration-150",
                    style: {
                      width: `${s?.silent ? 1.5 : Math.max(1.5, Math.min(100, ((s?.db ?? -60) + 60) * 1.55))}%`,
                    },
                  }),
                  s?.silent
                    ? null
                    : elem("div", {
                        className: "absolute top-0 h-full w-[1.5px] bg-[#f1eee2]/70",
                        style: {
                          left: `${Math.max(0, Math.min(100, ((s?.peakDb ?? -60) + 60) * 1.55))}%`,
                        },
                      }),
                ),
              ),
              elem(
                "div",
                {
                  className: "rounded-[13px] border border-white/[0.07] bg-[#10140f]/75 px-3.5 py-3",
                },
                elem(
                  "div",
                  {
                    className: "flex items-center justify-between",
                  },
                  elem(
                    "div",
                    {
                      className: "flex items-center gap-1.5",
                    },
                    elem(IconeEar, {
                      size: 11,
                      strokeWidth: 1.4,
                      className: "text-[#ffb27b]/70",
                    }),
                    elem(
                      "span",
                      {
                        className: "text-[8px] uppercase tracking-[0.17em] text-[#dfe4d7]/38",
                      },
                      "Estimation locale",
                    ),
                  ),
                  elem(
                    "span",
                    {
                      className:
                        "rounded-sm border border-white/[0.07] px-1.5 py-[2px] text-[6px] uppercase tracking-[0.15em] text-[#dfe4d7]/28",
                    },
                    s ? `${s.heard.toFixed(0)} s entendues · ${Math.round(s.stability * 100)} %` : "heuristique",
                  ),
                ),
                elem(
                  "div",
                  {
                    className: "mt-2 flex items-end justify-between gap-2",
                  },
                  elem(
                    "span",
                    {
                      className: "font-display text-[23px] leading-none tracking-[-0.025em] text-[#e9ecdf]",
                    },
                    s?.silent ? "Silence" : (o?.label ?? "Matière"),
                  ),
                  elem(
                    "span",
                    {
                      className: "font-mono text-[11px] text-[#a8eacd]/80",
                    },
                    s?.silent ? "mesuré" : `${o?.confidence ?? 0} %`,
                  ),
                ),
                elem(
                  "div",
                  {
                    className: "mt-2.5",
                  },
                  elem(JaugeFine, {
                    value: s?.silent ? 100 : (o?.confidence ?? 0),
                    tone: s?.silent ? "sand" : "mint",
                  }),
                ),
                elem(
                  "div",
                  {
                    className: "mt-2 flex flex-wrap gap-1.5",
                  },
                  (s?.classes ?? []).slice((s?.silent, 1), 3).map((E) =>
                    elem(
                      "span",
                      {
                        className:
                          "rounded-full border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[7px] uppercase tracking-[0.12em] text-[#dfe4d7]/35",
                        key: E.label,
                      },
                      E.label,
                      " · ",
                      E.confidence,
                      " %",
                    ),
                  ),
                ),
              ),
              elem(
                "div",
                {
                  className: "grid grid-cols-2 gap-x-3 gap-y-3.5",
                },
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Hauteur",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    s?.pitchLabel && (s.pitchConfidence ?? 0) > 0.22 ? s.pitchLabel : "indéterminée",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/28",
                    },
                    s?.pitch && (s.pitchConfidence ?? 0) > 0.22
                      ? `${Math.round(s.pitch)} Hz · conf. ${Math.round(s.pitchConfidence * 100)} %`
                      : "indices trop faibles",
                  ),
                ),
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Largeur stéréo",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    r.kind === "mic" ? "mono" : `${Math.round((s?.width ?? 0) * 100)} %`,
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/28",
                    },
                    "corr. ",
                    s ? (s.correlation >= 0 ? "+" : "") + s.correlation.toFixed(2) : "—",
                  ),
                ),
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Centre spectral",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    s ? formaterFrequence(s.centroid) : "—",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/28",
                    },
                    s ? (s.centroid > 3200 ? "claire" : s.centroid > 1200 ? "présente" : "mate") : "aucune matière",
                  ),
                ),
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Texture",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    s && !s.silent ? s.texture : "au repos",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/28",
                    },
                    "grav. ",
                    Math.round((s?.low ?? 0) * 100),
                    " · méd. ",
                    Math.round((s?.mid ?? 0) * 100),
                    " · aigu ",
                    Math.round((s?.high ?? 0) * 100),
                  ),
                ),
              ),
              elem(
                "div",
                {
                  className: "grid grid-cols-2 gap-x-3 gap-y-3.5 border-t border-white/[0.06] pt-3.5",
                },
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Pouls",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    s?.bpm ? `${Math.round(s.bpm)} BPM` : "indéterminé",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/30",
                    },
                    s?.bpm
                      ? `${s.bpmSource === "analyse" ? "grille du fichier" : "suivi en direct"} · ${Math.round(s.bpmConfidence * 100)} %`
                      : s && s.bpmConfidence > 0.05
                        ? `indice ${Math.round(s.bpmConfidence * 100)} % · trop faible`
                        : "aucune régularité",
                  ),
                ),
                elem(
                  "div",
                  null,
                  elem(
                    "p",
                    {
                      className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/28",
                    },
                    "Sonie K",
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 font-display text-[18px] leading-none text-[#e7e9dd]",
                    },
                    s && s.momentary > -69 ? `${s.momentary.toFixed(1)}` : "−∞",
                    " ",
                    elem(
                      "span",
                      {
                        className: "text-[9px] text-[#dfe4d7]/40",
                      },
                      "LUFS",
                    ),
                  ),
                  elem(
                    "p",
                    {
                      className: "mt-1 text-[8px] text-[#dfe4d7]/30",
                    },
                    "court terme ",
                    s && s.shortTerm > -69 ? s.shortTerm.toFixed(1) : "—",
                    " · rugosité ",
                    Math.round((s?.roughness ?? 0) * 100),
                  ),
                ),
              ),
              elem("div", {
                className: "h-px bg-white/[0.065]",
              }),
              elem(
                "div",
                null,
                elem(
                  "div",
                  {
                    className: "mb-2 flex items-center justify-between",
                  },
                  elem(
                    "div",
                    {
                      className: "flex items-center gap-1.5",
                    },
                    elem(IconeActivity, {
                      size: 11,
                      strokeWidth: 1.4,
                      className: "text-[#a8eacd]/65",
                    }),
                    elem(
                      "span",
                      {
                        className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                      },
                      "Sur le vif",
                    ),
                  ),
                  elem(
                    "span",
                    {
                      className: "font-mono text-[7px] text-[#dfe4d7]/22",
                    },
                    m.length,
                    " récents",
                  ),
                ),
                elem(
                  "div",
                  {
                    className: "space-y-1.5",
                  },
                  c.length
                    ? c.map((E, N) =>
                        elem(
                          "div",
                          {
                            className:
                              "flex items-start gap-2.5 rounded-lg border border-transparent px-1 py-1 transition hover:border-white/[0.055] hover:bg-white/[0.016]",
                            key: `${E.t}-${E.label}-${N}`,
                          },
                          elem("span", {
                            className: classes("mt-[5px] h-1 w-1 shrink-0 rounded-full", classeEvenement(E.kind)),
                          }),
                          elem(
                            "div",
                            {
                              className: "min-w-0 flex-1",
                            },
                            elem(
                              "div",
                              {
                                className: "flex items-baseline justify-between gap-2",
                              },
                              elem(
                                "p",
                                {
                                  className: "truncate text-[9.5px] text-[#dfe4d7]/72",
                                },
                                E.label,
                              ),
                              elem(
                                "span",
                                {
                                  className: "shrink-0 font-mono text-[7.5px] text-[#dfe4d7]/25",
                                },
                                formaterDuree(E.t, true),
                              ),
                            ),
                            E.note
                              ? elem(
                                  "p",
                                  {
                                    className: "mt-0.5 truncate text-[8px] text-[#dfe4d7]/27",
                                  },
                                  E.note,
                                )
                              : null,
                          ),
                        ),
                      )
                    : elem(
                        "div",
                        {
                          className:
                            "flex items-center gap-2 rounded-lg border border-dashed border-white/[0.07] px-2.5 py-3",
                        },
                        elem(IconeCircleDot, {
                          size: 11,
                          strokeWidth: 1.2,
                          className: "text-[#a8eacd]/40",
                        }),
                        elem(
                          "p",
                          {
                            className: "text-[8.5px] leading-4 text-[#dfe4d7]/32",
                          },
                          s?.silent
                            ? "Le calme est réel. Aucune attaque à signaler."
                            : "L’écoute commence ; les événements apparaîtront ici.",
                        ),
                      ),
                ),
              ),
              elem(
                "p",
                {
                  className: "border-t border-white/[0.055] pt-2.5 text-[8px] leading-[1.6] text-[#dfe4d7]/24",
                },
                r.kind === "mic"
                  ? "Les estimations gagnent en précision avec ce qui vient d’être réellement entendu. L’absence d’indice reste affichée comme telle."
                  : "Les mesures viennent du signal en cours de lecture ; les catégories sont une heuristique locale, pas un modèle de deep learning.",
              ),
            )
          : elem(
              "div",
              {
                className: "space-y-4",
              },
              r.kind === "mic"
                ? elem(
                    "div",
                    {
                      className: "rounded-[13px] border border-white/[0.07] bg-[#10140f]/70 p-4",
                    },
                    elem(
                      "div",
                      {
                        className:
                          "mb-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#a8eacd]/20 bg-[#a8eacd]/[0.045]",
                      },
                      elem(IconeAudioLines, {
                        size: 14,
                        strokeWidth: 1.4,
                        className: "text-[#a8eacd]/75",
                      }),
                    ),
                    elem(
                      "p",
                      {
                        className: "font-display text-[20px] leading-tight text-[#e9ecdf]",
                      },
                      "Un direct n’a pas encore de forme close.",
                    ),
                    elem(
                      "p",
                      {
                        className: "mt-2 text-[9px] leading-[1.7] text-[#dfe4d7]/38",
                      },
                      "L’onglet ",
                      elem(
                        "span",
                        {
                          className: "text-[#dfe4d7]/65",
                        },
                        "Ici",
                      ),
                      " mesure le présent. Pour qu’une lecture d’ensemble apparaisse − tempo, contrastes, retours − il faut une durée finie : un fichier ou l’une des démonstrations.",
                    ),
                    elem(
                      "div",
                      {
                        className: "mt-3 space-y-2",
                      },
                      elem(
                        "p",
                        {
                          className: "text-[7.5px] uppercase tracking-[0.17em] text-[#dfe4d7]/27",
                        },
                        "Estimation sur les dernières secondes",
                      ),
                      (s?.classes ?? []).slice(0, 3).map((E) =>
                        elem(
                          "div",
                          {
                            key: E.label,
                          },
                          elem(
                            "div",
                            {
                              className: "mb-1 flex justify-between text-[8px] text-[#dfe4d7]/45",
                            },
                            elem("span", null, E.label),
                            elem("span", null, E.confidence, " %"),
                          ),
                          elem(JaugeFine, {
                            value: E.confidence,
                            tone: E.label === "Voix" ? "ember" : "mint",
                          }),
                        ),
                      ),
                    ),
                    elem(
                      "button",
                      {
                        onClick: () => u("live"),
                        className:
                          "mt-4 inline-flex items-center gap-1.5 text-[8px] uppercase tracking-[0.16em] text-[#a8eacd]/70 transition hover:text-[#c9f3e2]",
                      },
                      "Revenir au direct ",
                      elem(IconeArrowUpRight, {
                        size: 10,
                      }),
                    ),
                  )
                : f || !i
                  ? elem(
                      "div",
                      {
                        className: "rounded-[13px] border border-white/[0.07] bg-[#10140f]/70 p-4",
                      },
                      elem(
                        "p",
                        {
                          className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/35",
                        },
                        "Analyse du fichier",
                      ),
                      elem(
                        "p",
                        {
                          className: "mt-2 font-display text-[24px] leading-none text-[#e9ecdf]",
                        },
                        Math.round(l * 100),
                        " %",
                      ),
                      elem(
                        "div",
                        {
                          className: "mt-3 h-[3px] overflow-hidden rounded-full bg-white/[0.07]",
                        },
                        elem("div", {
                          className:
                            "h-full rounded-full bg-gradient-to-r from-[#a8eacd] via-[#d9c7a3] to-[#ffb27b] transition-[width] duration-300",
                          style: {
                            width: `${Math.max(2, l * 100)}%`,
                          },
                        }),
                      ),
                      elem(
                        "p",
                        {
                          className: "mt-3 text-[8.5px] leading-[1.7] text-[#dfe4d7]/32",
                        },
                        "Les événements, le tempo, les sections et les retours de matière sont calculés localement, sans envoyer le son.",
                      ),
                    )
                  : elem(
                      Fragment,
                      null,
                      elem(
                        "div",
                        {
                          className: "flex items-center justify-between",
                        },
                        elem(
                          "div",
                          {
                            className:
                              "flex items-center gap-2 text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/33",
                          },
                          elem(IconeDisc3, {
                            size: 12,
                            strokeWidth: 1.3,
                            className: "text-[#ffb27b]/65",
                          }),
                          r.kind === "demo" ? "démonstration intégrée" : "fichier local",
                        ),
                        elem(
                          "span",
                          {
                            className: "font-mono text-[8px] text-[#dfe4d7]/25",
                          },
                          formaterDuree(i.duration),
                        ),
                      ),
                      elem(
                        "p",
                        {
                          className: "text-[10.5px] leading-[1.75] text-[#e6e8dc]/68",
                        },
                        i.summary,
                      ),
                      i.contrast
                        ? elem(
                            "div",
                            {
                              className:
                                "rounded-[13px] border border-[#ffb27b]/[0.16] bg-[linear-gradient(140deg,rgba(255,178,123,0.06),rgba(168,234,205,0.03))] p-3.5",
                            },
                            elem(
                              "p",
                              {
                                className: "text-[8px] uppercase tracking-[0.18em] text-[#ffb27b]/70",
                              },
                              "Même niveau, autre structure",
                            ),
                            elem(
                              "p",
                              {
                                className: "mt-1 text-[9px] leading-[1.6] text-[#dfe4d7]/45",
                              },
                              "Deux passages à ",
                              i.contrast.a.level.toFixed(0),
                              " et ",
                              i.contrast.b.level.toFixed(0),
                              " dB : le volume ne les distingue pas, leur organisation oui.",
                            ),
                            elem(
                              "div",
                              {
                                className: "mt-2.5 grid grid-cols-2 gap-2",
                              },
                              ["a", "b"].map((E) => {
                                const N = i.contrast[E];
                                return elem(
                                  "button",
                                  {
                                    onClick: () => v(N.start),
                                    className:
                                      "rounded-[10px] border border-white/[0.09] bg-black/25 p-2.5 text-left transition hover:border-[#ffb27b]/40 hover:bg-black/40",
                                    key: E,
                                  },
                                  elem(
                                    "span",
                                    {
                                      className: "flex items-baseline justify-between",
                                    },
                                    elem(
                                      "span",
                                      {
                                        className: "font-display text-[20px] leading-none text-[#f1eee2]",
                                      },
                                      E.toUpperCase(),
                                    ),
                                    elem(
                                      "span",
                                      {
                                        className: "font-mono text-[8px] text-[#ffb27b]/70",
                                      },
                                      formaterDuree(N.start),
                                      " ▶",
                                    ),
                                  ),
                                  elem(
                                    "span",
                                    {
                                      className: "mt-1.5 block text-[8px] leading-[1.5] text-[#dfe4d7]/45",
                                    },
                                    N.description,
                                  ),
                                );
                              }),
                            ),
                            i.contrast.differences.length
                              ? elem(
                                  "ul",
                                  {
                                    className: "mt-2.5 space-y-1",
                                  },
                                  i.contrast.differences.map((E) =>
                                    elem(
                                      "li",
                                      {
                                        className: "text-[8.5px] leading-[1.5] text-[#dfe4d7]/55",
                                        key: E,
                                      },
                                      "· ",
                                      E,
                                    ),
                                  ),
                                )
                              : null,
                            elem(
                              "p",
                              {
                                className:
                                  "mt-2.5 border-t border-white/[0.07] pt-2 text-[8.5px] leading-[1.6] text-[#e8e2d0]/70",
                              },
                              elem(
                                "span",
                                {
                                  className: "text-[#ffb27b]/80",
                                },
                                p.name,
                                " :",
                              ),
                              " ",
                              p.contrastCue,
                            ),
                          )
                        : elem(
                            "p",
                            {
                              className:
                                "rounded-lg border border-dashed border-white/[0.08] px-3 py-2.5 text-[8.5px] leading-[1.6] text-[#dfe4d7]/35",
                            },
                            "Aucun couple de passages au même niveau mais de structure franchement différente : le fichier est homogène, ou trop court.",
                          ),
                      i.tempoMap.length > 1
                        ? elem(
                            "div",
                            null,
                            elem(
                              "p",
                              {
                                className: "mb-1.5 text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                              },
                              "Carte du tempo",
                            ),
                            elem(
                              "div",
                              {
                                className: "flex h-7 items-end gap-[2px]",
                              },
                              i.tempoMap.map((E, N) =>
                                elem("button", {
                                  onClick: () => v(E.start),
                                  title: E.bpm
                                    ? `${formaterDuree(E.start)} · ${E.bpm} BPM (${Math.round(E.confidence * 100)} %)`
                                    : `${formaterDuree(E.start)} · indéterminé`,
                                  className: "flex-1 rounded-sm",
                                  style: {
                                    height: E.bpm ? `${30 + Math.min(70, ((E.bpm - 50) / 150) * 70)}%` : "12%",
                                    background: E.bpm
                                      ? `rgba(255,178,123,${0.25 + E.confidence * 0.6})`
                                      : "rgba(220,228,214,0.12)",
                                  },
                                  key: N,
                                }),
                              ),
                            ),
                            elem(
                              "p",
                              {
                                className: "mt-1 text-[7.5px] text-[#dfe4d7]/30",
                              },
                              "fenêtres de 6 s · hauteur = BPM local · gris = indéterminé",
                            ),
                          )
                        : null,
                      elem(
                        "div",
                        {
                          className: "grid grid-cols-2 gap-2.5",
                        },
                        elem(
                          "div",
                          {
                            className: "rounded-[13px] border border-white/[0.07] bg-[#10140f]/75 p-3",
                          },
                          elem(
                            "div",
                            {
                              className: "flex items-center gap-1.5",
                            },
                            elem(IconeRadar, {
                              size: 11,
                              strokeWidth: 1.3,
                              className: "text-[#ffb27b]/65",
                            }),
                            elem(
                              "span",
                              {
                                className: "text-[7px] uppercase tracking-[0.16em] text-[#dfe4d7]/30",
                              },
                              "Pouls",
                            ),
                          ),
                          elem(
                            "div",
                            {
                              className: "mt-1.5 flex items-baseline gap-1",
                            },
                            elem(
                              "span",
                              {
                                className: "font-display text-[30px] leading-none tracking-[-0.04em] text-[#f1eee2]",
                              },
                              i.tempo.bpm ? Math.round(i.tempo.bpm) : "—",
                            ),
                            elem(
                              "span",
                              {
                                className: "text-[8px] text-[#dfe4d7]/35",
                              },
                              "BPM",
                            ),
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1.5 text-[7.5px] leading-4 text-[#dfe4d7]/30",
                            },
                            i.tempo.bpm
                              ? `${i.tempo.variable ? "variable · " : ""}confiance ${Math.round(i.tempo.confidence * 100)} %`
                              : "indéterminé · pas de pouls stable",
                          ),
                          elem(
                            "div",
                            {
                              className: "mt-2",
                            },
                            elem(JaugeFine, {
                              value: i.tempo.bpm ? i.tempo.confidence * 100 : 8,
                              tone: "ember",
                            }),
                          ),
                        ),
                        elem(
                          "div",
                          {
                            className: "rounded-[13px] border border-white/[0.07] bg-[#10140f]/75 p-3",
                          },
                          elem(
                            "div",
                            {
                              className: "flex items-center gap-1.5",
                            },
                            elem(IconeBlend, {
                              size: 11,
                              strokeWidth: 1.3,
                              className: "text-[#a8eacd]/65",
                            }),
                            elem(
                              "span",
                              {
                                className: "text-[7px] uppercase tracking-[0.16em] text-[#dfe4d7]/30",
                              },
                              "Tonalité",
                            ),
                          ),
                          elem(
                            "div",
                            {
                              className: "mt-1.5 flex items-baseline gap-1",
                            },
                            elem(
                              "span",
                              {
                                className: "font-display text-[23px] leading-none tracking-[-0.03em] text-[#f1eee2]",
                              },
                              i.key.label ?? "—",
                            ),
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1.5 text-[7.5px] leading-4 text-[#dfe4d7]/30",
                            },
                            i.key.label
                              ? `confiance ${Math.round(i.key.confidence * 100)} %`
                              : "chromatisme diffus · hauteur globale non concluante",
                          ),
                          elem(
                            "div",
                            {
                              className: "mt-2",
                            },
                            elem(JaugeFine, {
                              value: i.key.label ? i.key.confidence * 100 : 8,
                              tone: "sand",
                            }),
                          ),
                        ),
                      ),
                      elem(
                        "div",
                        null,
                        elem(
                          "div",
                          {
                            className: "mb-2 flex items-center gap-1.5",
                          },
                          elem(IconeVolume1, {
                            size: 11,
                            strokeWidth: 1.4,
                            className: "text-[#d9c7a3]/65",
                          }),
                          elem(
                            "span",
                            {
                              className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                            },
                            "Le fichier en chiffres",
                          ),
                        ),
                        elem(
                          "div",
                          {
                            className:
                              "grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-[13px] border border-white/[0.06] bg-[#10140f]/50 px-3 py-3",
                          },
                          [
                            ["Dynamique", `${i.metrics.dynamicDb.toFixed(1)} dB`, "écart 5–95 %"],
                            ["Silence", `${Math.round(i.metrics.silenceRatio * 100)} %`, "sous le plancher"],
                            ["Attaques", `${i.metrics.attackRate.toFixed(1)} /s`, "événements détectés"],
                            ["Largeur", `${Math.round(i.metrics.stereoWidth * 100)} %`, "espace moyen"],
                            ["Crête", `${i.metrics.peakDb.toFixed(1)} dB`, "maximum du fichier"],
                            ["Hauteur nette", `${Math.round(i.metrics.harmonicity * 100)} %`, "trames à clarté > 0,9"],
                            [
                              "Fondamentale",
                              i.pitch.medianHz ? `${Math.round(i.pitch.medianHz)} Hz` : "indét.",
                              i.pitch.label ?? "pas de hauteur stable",
                            ],
                            [
                              "Pauses",
                              `${i.pauses.length}`,
                              `${i.pauses.filter((E) => E.end - E.start < 0.6).length} hésitations`,
                            ],
                          ].map(([E, N, L]) =>
                            elem(
                              "div",
                              {
                                key: E,
                              },
                              elem(
                                "p",
                                {
                                  className: "text-[7px] uppercase tracking-[0.14em] text-[#dfe4d7]/27",
                                },
                                E,
                              ),
                              elem(
                                "p",
                                {
                                  className: "mt-0.5 font-mono text-[10px] text-[#e6e8dc]/70",
                                },
                                N,
                              ),
                              elem(
                                "p",
                                {
                                  className: "mt-0.5 text-[7px] text-[#dfe4d7]/22",
                                },
                                L,
                              ),
                            ),
                          ),
                        ),
                      ),
                      elem(
                        "div",
                        null,
                        elem(
                          "div",
                          {
                            className: "mb-2 flex items-center justify-between",
                          },
                          elem(
                            "div",
                            {
                              className: "flex items-center gap-1.5",
                            },
                            elem(IconeMoveUpRight, {
                              size: 11,
                              strokeWidth: 1.4,
                              className: "text-[#8ab8c8]/70",
                            }),
                            elem(
                              "span",
                              {
                                className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                              },
                              "Grandes catégories",
                            ),
                          ),
                          elem(
                            "span",
                            {
                              className: "text-[6.5px] uppercase tracking-[0.15em] text-[#dfe4d7]/23",
                            },
                            "confiance locale",
                          ),
                        ),
                        elem(
                          "div",
                          {
                            className: "space-y-2 rounded-[13px] border border-white/[0.06] bg-[#10140f]/50 px-3 py-3",
                          },
                          g.map((E, N) =>
                            elem(
                              "div",
                              {
                                key: E.label,
                              },
                              elem(
                                "div",
                                {
                                  className: "mb-1 flex items-baseline justify-between",
                                },
                                elem(
                                  "span",
                                  {
                                    className: classes(
                                      "text-[9px]",
                                      N === 0 ? "text-[#e9ecdf]/78" : "text-[#dfe4d7]/40",
                                    ),
                                  },
                                  E.label,
                                  N === 0 && y
                                    ? elem(
                                        "span",
                                        {
                                          className: "ml-1.5 text-[7px] text-[#dfe4d7]/25",
                                        },
                                        "probable",
                                      )
                                    : null,
                                ),
                                elem(
                                  "span",
                                  {
                                    className: "font-mono text-[8px] text-[#dfe4d7]/35",
                                  },
                                  E.confidence,
                                  " %",
                                ),
                              ),
                              elem(JaugeFine, {
                                value: E.confidence,
                                tone: N === 0 ? "mint" : "sand",
                              }),
                            ),
                          ),
                          y
                            ? elem(
                                "p",
                                {
                                  className: "pt-1 text-[7.5px] leading-4 text-[#dfe4d7]/26",
                                },
                                y.note,
                                ". Règles acoustiques transparentes (MFCC Meyda, clarté McLeod, modulation syllabique), pas de modèle neuronal.",
                              )
                            : null,
                        ),
                      ),
                      elem(
                        "div",
                        null,
                        elem(
                          "div",
                          {
                            className: "mb-2 flex items-center justify-between",
                          },
                          elem(
                            "span",
                            {
                              className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                            },
                            "Ce qui revient",
                          ),
                          elem(
                            "span",
                            {
                              className: "font-mono text-[7px] text-[#dfe4d7]/22",
                            },
                            "similarité spectrale",
                          ),
                        ),
                        i.recurrences.length
                          ? elem(
                              "div",
                              {
                                className: "space-y-1.5",
                              },
                              i.recurrences.map((E, N) =>
                                elem(
                                  "div",
                                  {
                                    className:
                                      "flex items-center gap-2 rounded-lg border border-[#a8eacd]/[0.08] bg-[#a8eacd]/[0.025] px-2.5 py-2",
                                    key: `${E.from}-${E.to}-${N}`,
                                  },
                                  elem("span", {
                                    className: "h-1 w-1 rounded-full bg-[#a8eacd]/70",
                                  }),
                                  elem(
                                    "p",
                                    {
                                      className: "min-w-0 flex-1 truncate text-[8.5px] text-[#dfe4d7]/57",
                                    },
                                    E.label,
                                  ),
                                  elem(
                                    "span",
                                    {
                                      className: "shrink-0 font-mono text-[7px] text-[#a8eacd]/55",
                                    },
                                    formaterDuree(E.from),
                                    " → ",
                                    formaterDuree(E.to),
                                  ),
                                ),
                              ),
                            )
                          : elem(
                              "p",
                              {
                                className:
                                  "rounded-lg border border-dashed border-white/[0.07] px-2.5 py-2.5 text-[8px] leading-4 text-[#dfe4d7]/27",
                              },
                              "Aucun retour franc. Le fichier préfère se transformer plutôt que se répéter.",
                            ),
                      ),
                      elem(
                        "div",
                        null,
                        elem(
                          "div",
                          {
                            className: "mb-2 flex items-center justify-between",
                          },
                          elem(
                            "span",
                            {
                              className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/37",
                            },
                            "Séquences repérées",
                          ),
                          elem(
                            "span",
                            {
                              className: "font-mono text-[7px] text-[#dfe4d7]/22",
                            },
                            i.sections.length,
                          ),
                        ),
                        elem(
                          "div",
                          {
                            className: "space-y-1",
                          },
                          i.sections.slice(0, 7).map((E, N) =>
                            elem(
                              "div",
                              {
                                className: "flex items-center gap-2 py-1",
                                key: `${E.start}-${N}`,
                              },
                              elem("span", {
                                className: "h-[3px] w-[3px] shrink-0 rounded-full",
                                style: {
                                  backgroundColor: E.color,
                                },
                              }),
                              elem(
                                "span",
                                {
                                  className: "w-[72px] shrink-0 text-[8.5px] text-[#dfe4d7]/58",
                                },
                                E.label,
                              ),
                              elem(
                                "span",
                                {
                                  className:
                                    "min-w-0 flex-1 truncate text-right font-mono text-[7px] text-[#dfe4d7]/23",
                                },
                                formaterDuree(E.start),
                                "–",
                                formaterDuree(E.end),
                              ),
                            ),
                          ),
                        ),
                      ),
                      elem(
                        "div",
                        {
                          className: "space-y-1.5 border-t border-white/[0.055] pt-3",
                        },
                        i.warnings.length
                          ? i.warnings.slice(0, 3).map((E) =>
                              elem(
                                "p",
                                {
                                  className: "flex items-start gap-1.5 text-[7.5px] leading-4 text-[#dfe4d7]/25",
                                  key: E,
                                },
                                elem("span", {
                                  className: "mt-[5px] h-[3px] w-[3px] shrink-0 rounded-full bg-[#ffb27b]/40",
                                }),
                                E,
                              ),
                            )
                          : elem(
                              "p",
                              {
                                className: "text-[7.5px] leading-4 text-[#dfe4d7]/24",
                              },
                              "Estimation locale, sans envoi réseau. Les valeurs de confiance reflètent des indices acoustiques, pas une vérité absolue.",
                            ),
                      ),
                    ),
            ),
      ),
    );
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { Inspecteur });
})((window.Sillage = window.Sillage || {}));

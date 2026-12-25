import { useRef, useState } from "react";
import type { Engine, WeatherTool } from "../engine";
import type { WeatherOverlay } from "../weather/types";
import type { SavedWeatherState } from "../weather/WeatherSim";

type WTab = "vues" | "doigts" | "frise" | "source";

const OVERLAYS: { id: WeatherOverlay; label: string; desc: string }[] = [
  { id: "none", label: "Naturelle", desc: "Diorama nuageux pur" },
  { id: "wind", label: "Vents", desc: "Filets de particules" },
  { id: "pressure", label: "Pression", desc: "Isobares & cyclones" },
  { id: "temp", label: "Température", desc: "Air & saisons" },
  { id: "rain", label: "Pluie & neige", desc: "Précipitations" },
  { id: "waves", label: "Vagues", desc: "Houle & œil calme" },
  { id: "lightning", label: "Foudre", desc: "Foyers orageux" },
  { id: "pulse", label: "Le Pouls", desc: "Jets, ITCZ & vols" },
];

const TOOLS: { id: Exclude<WeatherTool, null>; label: string; note: string }[] = [
  { id: "depression", label: "Créer dépression / cyclone", note: "Sur mer chaude tropicale : naît un cyclone" },
  { id: "warm", label: "Réchauffer un océan", note: "+4,5 °C d'anomalie marine (carburant à cyclones)" },
  { id: "blow", label: "Souffler sur un front", note: "Impulsion de vent sur le courant" },
  { id: "storm", label: "Semer un orage", note: "Enclume convective, pluie et éclairs" },
];

const STAGE_FR: Record<string, string> = {
  genesis: "Genèse",
  storm: "Tempête",
  cat1: "Cyclone Cat. 1",
  cat2: "Cyclone Cat. 2",
  cat3: "Cyclone Cat. 3",
  cat4: "Cyclone Cat. 4",
  cat5: "Cyclone Cat. 5",
  weakening: "En dissipation",
};

const pad = (n: number) => String(n).padStart(2, "0");
const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function WeatherPanel({
  engine: E,
  onClose,
  onRefresh,
  onToast,
}: {
  engine: Engine;
  onClose: () => void;
  onRefresh: () => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<WTab>("vues");
  const [saveName, setSaveName] = useState("");
  const [seedInput, setSeedInput] = useState(String(E.weatherSim.seed));
  const [feedMsg, setFeedMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const saveFileRef = useRef<HTMLInputElement>(null);

  const meta = E.activeWeather.getMeta();
  const storms = E.activeWeather.getStorms();
  const localW = E.getCameraWeather();
  const hist = E.weatherSim.history;
  const savedList = E.listSavedWeather();

  const onImportWeatherJson = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result));
        E.useWeatherSource("custom", json);
        setFeedMsg(`Grille « ${f.name} » chargée (${E.weatherFeedDiag?.srcWidth}×${E.weatherFeedDiag?.srcHeight}).`);
      } catch (err) {
        setFeedMsg(`Format JSON invalide : ${String((err as Error)?.message ?? err)}`);
      }
      onRefresh();
    };
    reader.readAsText(f);
    ev.target.value = "";
  };

  const onImportSaveJson = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const s = JSON.parse(String(reader.result)) as SavedWeatherState;
        if (s.version !== 1 || typeof s.seed !== "number") throw new Error("Format de sauvegarde non reconnu.");
        E.loadWeatherSituation(s);
        setSeedInput(String(s.seed));
        onToast(`Situation « ${s.name} » restaurée.`);
      } catch {
        onToast("Impossible de lire cette sauvegarde météo.");
      }
      onRefresh();
    };
    reader.readAsText(f);
    ev.target.value = "";
  };

  const exportSaveFile = () => {
    const state = E.weatherSim.exportState(saveName || "situation-meteo");
    const blob = new Blob([JSON.stringify(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meteo-graine-${state.seed}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Onglets + mention honnête de la source */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap gap-1.5">
          {([
            ["vues", "Vues & cyclones"],
            ["doigts", "Doigts dans les nuages"],
            ["frise", "Remonter le temps"],
            ["source", "Vraie météo"],
          ] as const).map(([id, l]) => (
            <button key={id} className={`chip ${tab === id ? "chip-on" : ""}`} onClick={() => setTab(id)}>
              {l}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-white/50">
          {meta.status === "simulated" ? "Simulée (non prévision)" : E.weatherMode === "sample" ? "Exemple fabriqué" : meta.status === "recorded" ? "Enregistrée" : "En direct"} · {fmtDate(meta.dataTimeMs)}
        </span>
      </div>

      {/* ONGLET 1 : Vues superposables & Cyclones */}
      {tab === "vues" && (
        <div className="space-y-3.5">
          {/* Sonde locale sous le regard */}
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-white/[0.04] px-2.5 py-2 text-center">
            <div>
              <div className="text-[10px] text-white/45">Température</div>
              <div className="font-medium text-[#f4e2ba]">{localW.temp.toFixed(1)} °C</div>
            </div>
            <div>
              <div className="text-[10px] text-white/45">Vent</div>
              <div className="font-medium text-[#f4e2ba]">{Math.round(localW.windSpeed * 3.6)} km/h</div>
            </div>
            <div>
              <div className="text-[10px] text-white/45">Pression</div>
              <div className="font-medium text-[#f4e2ba]">{Math.round(localW.pressure)} hPa</div>
            </div>
            <div>
              <div className="text-[10px] text-white/45">{localW.inEye ? "Œil du cyclone" : localW.rain > 0.5 ? "Pluie" : "Vagues"}</div>
              <div className="font-medium text-[#f4e2ba]">
                {localW.inEye ? "Calme bleu" : localW.rain > 0.5 ? `${localW.rain.toFixed(1)} mm/h` : `${localW.waves.toFixed(1)} m`}
              </div>
            </div>
          </div>

          {/* Couches superposables (une seule à la fois par défaut) */}
          <div>
            <div className="mb-1.5 text-white/55">Couche d'analyse (une seule à la fois)</div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {OVERLAYS.map((ov) => (
                <button
                  key={ov.id}
                  onClick={() => { E.setWeatherOverlay(ov.id); onRefresh(); }}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    E.weatherVisuals.overlay === ov.id ? "border-[#c9a35c] bg-[#c9a35c]/22" : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  }`}
                >
                  <div className="font-serif text-[13px] text-[#f1ddb0]">{ov.label}</div>
                  <div className="text-[10px] text-white/50">{ov.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Systèmes cycloniques vivants */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-white/55">
              <span>Cyclones & dépressions actifs ({storms.length})</span>
              {E.followedStormId && (
                <button className="text-[#f1ddb0] underline" onClick={() => { E.followedStormId = null; onRefresh(); }}>
                  Arrêter le suivi
                </button>
              )}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {storms.map((st) => (
                <div key={st.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-serif text-[13px] text-[#f4e2ba]">
                      <span className={`inline-block h-2 w-2 rounded-full ${st.tropical ? "bg-amber-400" : "bg-sky-300"}`} />
                      <span className="truncate">{st.name}</span>
                    </div>
                    <div className="text-[10px] text-white/55">
                      {STAGE_FR[st.stage] ?? st.stage} · {Math.round(st.pressureHpa)} hPa · {Math.round(st.maxWindMs * 3.6)} km/h
                      {st.overLand ? " · sur terre" : ` · mer ${st.sstC.toFixed(0)}°C`}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button className="chip" onClick={() => { E.flyToStorm(st, false); onClose(); }}>
                      Suivre
                    </button>
                    {st.tropical && (
                      <button className="chip border-[#c9a35c]/60 text-[#f5e3ba]" onClick={() => { E.flyToStorm(st, true); onClose(); }}>
                        Dans l'œil
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {storms.length === 0 && <div className="text-white/45">Calme relatif — accélérez le temps ou créez une dépression.</div>}
            </div>
          </div>

          {/* Réglage des éclairs (doux et espacés, réductibles jusqu'à 0) */}
          <label className="block">
            <span className="text-white/60">Intensité & fréquence des éclairs : {Math.round(E.weatherSim.lightningScale * 100)} %</span>
            <input
              type="range" min={0} max={1} step={0.1} value={E.weatherSim.lightningScale} className="slider"
              onChange={(ev) => { E.weatherSim.lightningScale = Number(ev.target.value); onRefresh(); }}
            />
          </label>
        </div>
      )}

      {/* ONGLET 2 : Les doigts dans les nuages */}
      {tab === "doigts" && (
        <div className="space-y-3">
          <p className="text-white/60">
            Choisissez un geste puis touchez n'importe où sur la planète pour voir les conséquences se propager dans l'atmosphère et sur le trafic :
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {TOOLS.map((t) => {
              const on = E.weatherTool === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    E.weatherTool = on ? null : t.id;
                    onRefresh();
                    if (!on) {
                      onToast(`Outil actif : ${t.label} — touchez la planète`);
                      onClose();
                    }
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    on ? "border-[#c9a35c] bg-[#c9a35c]/25" : "border-white/10 bg-white/[0.04] hover:border-[#c9a35c]/50"
                  }`}
                >
                  <div className="font-serif text-[13px] text-[#f1ddb0]">{t.label}</div>
                  <div className="text-[10px] text-white/50">{t.note}</div>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {[["Hiver (jan.)", 0, 15], ["Printemps", 3, 15], ["Été (juil.)", 6, 15], ["Automne", 9, 15]].map(([l, m, j]) => (
                <button
                  key={l as string}
                  className="chip"
                  onClick={() => {
                    const d = new Date(E.clock.time);
                    d.setMonth(m as number, j as number);
                    E.clock.set(d.getTime());
                    E.poke();
                    onRefresh();
                  }}
                >
                  {l as string}
                </button>
              ))}
            </div>
            <button
              className="chip border-amber-400/50 text-amber-200"
              onClick={() => { E.resetWeather(); onToast("Atmosphère remise à zéro."); onRefresh(); }}
            >
              Tout défaire
            </button>
          </div>
        </div>
      )}

      {/* ONGLET 3 : Remonter le temps, comparer & sauvegarder */}
      {tab === "frise" && (
        <div className="space-y-3.5">
          {E.weatherMode !== "simulated" ? (
            <div className="rounded-lg bg-white/[0.04] p-3 text-white/65">
              La frise et les sauvegardes s'appliquent à la météo simulée. Revenez à la simulation dans l'onglet « Vraie météo ».
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between text-white/65">
                  <span>
                    Frise des derniers jours ({hist.length} instantanés · mémoire bornée)
                  </span>
                  {E.weatherSim.scrubIndex !== null && (
                    <button
                      className="text-[#f1ddb0] underline"
                      onClick={() => { E.weatherSim.scrubIndex = null; E.weatherSim.compareIndex = null; E.clouds.invalidate(); E.poke(); onRefresh(); }}
                    >
                      Revenir au direct simulé
                    </button>
                  )}
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, hist.length - 1)}
                  value={E.weatherSim.scrubIndex ?? Math.max(0, hist.length - 1)}
                  className="slider mt-1"
                  onChange={(ev) => {
                    const idx = Number(ev.target.value);
                    E.weatherSim.scrubIndex = idx === hist.length - 1 ? null : idx;
                    E.clouds.invalidate();
                    E.poke();
                    onRefresh();
                  }}
                />
                <div className="flex justify-between text-[10px] text-white/45">
                  <span>{hist[0] ? fmtDate(hist[0].timeMs) : "—"}</span>
                  <span className="text-[#f1ddb0]">{fmtDate(meta.dataTimeMs)}</span>
                  <span>{hist[hist.length - 1] ? fmtDate(hist[hist.length - 1].timeMs) : "—"}</span>
                </div>
              </div>

              {/* Comparaison A/B entre deux instants */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                <span className="text-white/65">Comparer avec un instant antérieur (Δ pression) :</span>
                {E.weatherSim.compareIndex === null ? (
                  <button
                    className="chip"
                    disabled={hist.length < 2}
                    onClick={() => {
                      E.weatherSim.compareIndex = Math.max(0, (E.weatherSim.scrubIndex ?? hist.length - 1) - Math.min(12, hist.length - 1));
                      E.poke();
                      onRefresh();
                    }}
                  >
                    Activer comparaison (-12 h)
                  </button>
                ) : (
                  <>
                    <span className="text-[#f1ddb0]">Réf. {fmtDate(hist[E.weatherSim.compareIndex]?.timeMs ?? 0)}</span>
                    <button className="chip" onClick={() => { E.weatherSim.compareIndex = null; E.poke(); onRefresh(); }}>
                      Quitter comparaison
                    </button>
                  </>
                )}
              </div>

              {/* Graine déterministe */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white/60">Graine (même graine = même histoire) :</span>
                <input
                  type="number"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  className="w-28 rounded-lg border border-white/15 bg-black/35 px-2 py-1 text-xs text-white"
                />
                <button
                  className="chip"
                  onClick={() => {
                    const n = Math.max(1, parseInt(seedInput, 10) || 20260714);
                    E.weatherSim.reset(E.clock.time, E.clock.season, n);
                    E.clouds.invalidate();
                    E.poke();
                    onToast(`Nouvelle histoire météo (graine ${n})`);
                    onRefresh();
                  }}
                >
                  Appliquer
                </button>
                <button
                  className="chip"
                  onClick={() => {
                    const n = Math.floor(100000 + Math.random() * 899999);
                    setSeedInput(String(n));
                    E.weatherSim.reset(E.clock.time, E.clock.season, n);
                    E.clouds.invalidate();
                    E.poke();
                    onRefresh();
                  }}
                >
                  Hasard
                </button>
              </div>

              {/* Enregistrer / recharger une situation */}
              <div className="space-y-2 border-t border-white/10 pt-2.5">
                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="text"
                    placeholder="Nom de la situation…"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    className="min-w-[140px] flex-1 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1 text-xs text-white"
                  />
                  <button
                    className="chip chip-on"
                    onClick={() => { E.saveWeatherSituation(saveName); setSaveName(""); onToast("Situation enregistrée."); onRefresh(); }}
                  >
                    Enregistrer
                  </button>
                  <button className="chip" onClick={exportSaveFile}>Exporter JSON</button>
                  <button className="chip" onClick={() => saveFileRef.current?.click()}>Importer…</button>
                  <input ref={saveFileRef} type="file" accept=".json,application/json" className="hidden" onChange={onImportSaveJson} />
                </div>
                {savedList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedList.map((s, idx) => (
                      <button
                        key={idx}
                        className="chip"
                        onClick={() => { E.loadWeatherSituation(s); setSeedInput(String(s.seed)); onToast(`Situation « ${s.name} » chargée.`); onRefresh(); }}
                      >
                        {s.name} ({fmtDate(s.timeMs)})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ONGLET 4 : La prise pour la vraie météo (GFS / ICON / Satellite) */}
      {tab === "source" && (
        <div className="space-y-3 leading-relaxed text-white/75">
          <div className="flex flex-wrap gap-2">
            <button
              className={`chip ${E.weatherMode === "simulated" ? "chip-on" : ""}`}
              onClick={() => { E.useWeatherSource("simulated"); setFeedMsg(""); onRefresh(); }}
            >
              Météo simulée (défaut)
            </button>
            <button
              className={`chip ${E.weatherMode === "sample" ? "chip-on" : ""}`}
              onClick={() => {
                E.useWeatherSource("sample");
                setFeedMsg("Exemple GFS/ICON 10° (4 échéances de 6 h, volontairement incomplet) en cours de rejeu par advection.");
                onRefresh();
              }}
            >
              Rejouer l'exemple GFS / ICON
            </button>
            <button className="chip" onClick={() => fileRef.current?.click()}>
              Importer une grille JSON…
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onImportWeatherJson} />
          </div>

          {feedMsg && <div className="rounded-lg border border-[#c9a35c]/35 bg-[#c9a35c]/10 px-3 py-2 text-[#f3dfb2]">{feedMsg}</div>}
          {E.weatherFeedDiag && (
            <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] text-white/70">
              <strong>Diagnostic de la prise météo :</strong> {E.weatherFeedDiag.model} · grille source{" "}
              {E.weatherFeedDiag.srcWidth}×{E.weatherFeedDiag.srcHeight} · {E.weatherFeedDiag.frameCount} échéances (pas{" "}
              {E.weatherFeedDiag.stepHours} h) · {E.weatherFeedDiag.cycloneCount} cyclones ·{" "}
              {E.weatherFeedDiag.lightningCount} éclairs.
              {E.weatherFeedDiag.missingFields.length > 0 && (
                <div className="mt-1 text-amber-200/85">
                  Champs absents comblés automatiquement : {E.weatherFeedDiag.missingFields.join(", ")}.
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-white/55">
            Entre deux échéances espacées de plusieurs heures, les nuages et la pluie sont <strong>transportés par le vent (advection)</strong> au lieu d'un fondu linéaire fantôme.
          </p>
          <p className="text-[11px] text-white/50">
            Aucun appel réseau par défaut et aucune clé embarquée. Pour connecter un flux réel : Open-Meteo (CC BY 4.0, non commercial sans clé) ou un petit convertisseur GRIB2 → JSON pour NOAA GFS (domaine public) et DWD ICON (CC BY 4.0).
          </p>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Engine, type Settings } from "./engine";
import { Ambience } from "./audio/ambience";
import { PLACES, type Place } from "./ui/places";
import { CREDITS } from "./ui/credits";
import { HubCard, VehicleCard } from "./ui/TrafficCards";
import { WeatherPanel } from "./ui/WeatherPanel";
import { MissionCard, MoonPanel } from "./ui/MoonPanel";
import { mesurer, type Releve } from "./ui/measure";
import { FAMILY_LABEL_FR, FAMILY_LIST, type VehicleFamily } from "./traffic/types";

type Panel = null | "lieux" | "lune" | "trafic" | "meteo" | "temps" | "reglages" | "credits";
type TrafficTab = "filtres" | "histoires" | "flux";

const RATES = [
  { r: 0, l: "Pause" },
  { r: 1, l: "×1" },
  { r: 10, l: "×10" },
  { r: 60, l: "1 min/s" },
  { r: 600, l: "10 min/s" },
  { r: 3600, l: "1 h/s" },
  { r: 86400, l: "1 j/s" },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

function Btn({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`btn ${active ? "btn-on" : ""}`}>
      {children}
    </button>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-6 py-2 text-left">
      <span>{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? "bg-[#b8924f]" : "bg-white/15"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#fff6e4] transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function rateLabel(E: Engine | null) {
  if (!E) return "";
  if (E.clock.realtime) return "temps réel";
  if (E.clock.rate === 0) return "pause";
  if (E.clock.rate === 1) return "×1";
  if (E.clock.rate === 60) return "×60 (1 min/s)";
  if (E.clock.rate === 600) return "×600 (10 min/s)";
  if (E.clock.rate === 3600) return "×3600 (1 h/s)";
  if (E.clock.rate === 86400) return "1 j/s";
  return `×${E.clock.rate}`;
}

export default function App() {
  const glRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const audio = useRef(new Ambience());
  const fileRef = useRef<HTMLInputElement>(null);

  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [trafficTab, setTrafficTab] = useState<TrafficTab>("filtres");
  const [visible, setVisible] = useState(true);
  const [contemplate, setContemplate] = useState(false);
  const [, setTick] = useState(0);
  const [sound, setSound] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [hint, setHint] = useState(true);
  const [feedMsg, setFeedMsg] = useState("");
  const [toast, setToast] = useState("");
  const [mesure, setMesure] = useState<string | null>(null);
  const [releve, setReleve] = useState<Releve | null>(null);

  const hideTimer = useRef(0);
  const toastTimer = useRef(0);
  const panelRef = useRef<Panel>(null);
  panelRef.current = panel;
  const contRef = useRef(false);
  const showUIRef = useRef(false);
  contRef.current = contemplate;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 4200);
  }, []);

  const wake = useCallback(() => {
    if (contRef.current) return;
    setVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      const e = engine.current;
      if (!panelRef.current && !e?.selectedVehicleId && !e?.selectedHubId && !e?.selectedMissionId && !e?.weatherTool) setVisible(false);
    }, 6500);
  }, []);

  // contemplation ou Tour du Monde : écran maintenu allumé
  useEffect(() => {
    if (engine.current) engine.current.rig.contemplate = contemplate;
    const keepOn = contemplate || Boolean(engine.current?.tour.active);
    if (!keepOn) return;
    let lock: { release(): Promise<void> } | null = null;
    const wl = (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock;
    wl?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, [contemplate]);

  useEffect(() => {
    let dead = false;
    Engine.create(glRef.current!, labelRef.current!, labelRef.current!, (p) => !dead && setProgress(p))
      .then((e) => {
        if (dead) return e.dispose();
        engine.current = e;
        (window as unknown as { terre: Engine }).terre = e;
        e.onSelectionChange = () => {
          setTick((t) => t + 1);
          wake();
        };
        e.onThunder = (dKm) => {
          if (audio.current.on) audio.current.triggerThunder(dKm);
        };
        e.preparationMs = performance.now();
        e.rig.onActivity = () => {
          setHint(false);
          wake();
        };
        e.rig.onTap = (x, y) => {
          if (contRef.current) {
            setContemplate(false);
            contRef.current = false;
            wake();
            return;
          }
          // Si le Tour du Monde tourne, un toucher redonne la main tout en douceur
          if (e.tour.active) {
            e.tour.stop(e);
            showToast("Tour du monde mis en pause — vous avez la main.");
            wake();
            return;
          }
          // Si un outil « Les doigts dans les nuages » est actif, on l'applique ici !
          if (e.weatherTool) {
            const msg = e.applyWeatherToolAt(x, y);
            if (msg) showToast(msg);
            wake();
            return;
          }
          // Sinon, sélection d'un avion, navire, aéroport ou port
          if (e.pickAt(x, y)) {
            setPanel(null);
            panelRef.current = null;
            wake();
            return;
          }
          if (e.selectedVehicleId || e.selectedHubId) e.clearSelection();
          if (e.selectedMissionId) e.selectMission(null);
          setPanel(null);
          panelRef.current = null;
          wake();
        };
        setTimeout(() => setReady(true), 350);
        wake();
        setTimeout(() => setHint(false), 12000);
      })
      .catch((err) => setError(String(err?.message ?? err)));
    return () => {
      dead = true;
      engine.current?.dispose();
    };
  }, [wake, showToast]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
      const e = engine.current;
      if (e && audio.current.on) {
        const rec = e.rig.followMode !== "none" ? e.getSelectedRecord() : null;
        audio.current.setContext(e.rig.dist, rec ? rec.kind : null, e.isNearPort(), e.getCameraWeather(), e.tour.active);
      }
    }, 500);
    return () => clearInterval(id);
  }, []);

  // Les noms de la carte évitent les bandeaux et les cartes affichés
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    const z = showUIRef.current ? [...document.querySelectorAll("[data-ui]")].map((q) => q.getBoundingClientRect()).filter((r) => r.width > 0) : [];
    e.labels.reserved = z.map((r) => [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  });

  const lancerMesure = async () => {
    const e = engine.current;
    if (!e || mesure !== null) return;
    setPanel(null);
    setReleve(null);
    setMesure("");
    try {
      setReleve(await mesurer(e, setMesure));
    } finally {
      setMesure(null);
      wake();
    }
  };

  const E = engine.current;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    if (!E) return;
    E.settings[k] = v;
    E.poke();
    setTick((t) => t + 1);
  };
  const open = (p: Panel) => {
    setPanel((c) => (c === p ? null : p));
    wake();
  };
  const go = (p: Place) => {
    if (E?.tour.active) E.tour.stop(E);
    if (E && E.rig.focus !== "earth") E.focusBody("earth");
    E?.rig.releaseFollow();
    E?.rig.flyTo(p.lat, p.lon, p.dist, p.bearing);
    setPanel(null);
    wake();
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void document.documentElement
        .requestFullscreen?.()
        .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape").catch(() => {}))
        .catch(() => {});
  };

  const takePhoto = () => {
    if (!E) return;
    showToast("Capture photo haute définition…");
    E.capturePhotoHD((dataUrl) => {
      if (!dataUrl) {
        showToast("Capture impossible sur ce navigateur.");
        return;
      }
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `la-terre-sous-cloche-${Date.now()}.png`;
      a.click();
      showToast("Photo HD enregistrée.");
    });
  };

  const toggleFamily = (fam: VehicleFamily) => {
    if (!E) return;
    E.traffic.filter.families[fam] = !E.traffic.filter.families[fam];
    E.poke();
    setTick((t) => t + 1);
  };

  const onImportFeed = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !E) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result));
        E.useSource("custom", json);
        setFeedMsg(`Fichier « ${f.name} » chargé : ${E.feedDiag?.objectsCount ?? 0} objets.`);
      } catch {
        setFeedMsg("Format JSON non reconnu (attendu : OpenSky /states/all, AIS JSON ou enveloppe mixte).");
      }
      setTick((t) => t + 1);
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const date = new Date(E?.clock.time ?? Date.now());
  const pad = (n: number) => String(n).padStart(2, "0");
  const dayStr = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const tourRunning = Boolean(E?.tour.active);
  // Pendant le Tour du Monde, aucun texte imposé : l'interface s'efface !
  const showUI = ready && visible && !contemplate && !tourRunning && mesure === null;
  showUIRef.current = showUI;
  const selRec = E?.getSelectedRecord() ?? null;
  const selHub = E?.getSelectedHubDetails() ?? null;
  const selMission = E?.getSelectedMission() ?? null;
  const wMeta = E?.activeWeather.getMeta();
  const focus = E?.rig.focus ?? "earth";

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#07060a] text-[#efe6d4]">
      <canvas ref={glRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={labelRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* veille d'atelier */}
      <div className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#07060a] transition-opacity duration-[1600ms] ${ready ? "opacity-0" : "opacity-100"}`}>
        <div className="font-serif text-3xl tracking-[0.22em] text-[#e6cd96] sm:text-4xl">LA TERRE SOUS CLOCHE</div>
        <div className="mt-3 font-serif text-sm italic text-white/50">{error ? "La maquette n'a pas pu s'ouvrir" : "La cloche s'entr'ouvre, le vent se lève…"}</div>
        <div className="mt-8 h-px w-64 bg-white/10">
          <div className="h-px bg-[#d8b46c] transition-all" style={{ width: `${progress * 100}%` }} />
        </div>
        {error && <div className="mt-4 max-w-md px-6 text-center text-xs text-red-300">{error} — WebGL 2 est nécessaire (Chrome à jour).</div>}
      </div>

      {/* Toast discret (actions météo / photo / reprise de main) */}
      {toast && (
        <div className="pointer-events-none absolute left-1/2 top-5 z-20 -translate-x-1/2 rounded-full border border-[#c9a35c]/40 bg-[#0d0b10]/80 px-4 py-1.5 text-xs text-[#f4e2ba] backdrop-blur-md">
          {toast}
        </div>
      )}

      {mesure !== null && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#c9a35c]/40 bg-[#0d0b10]/80 px-4 py-1.5 text-xs text-[#f4e2ba]">
          Mesure en cours, ne touchez pas l'écran — {mesure || "préparation"}
        </div>
      )}
      {releve && (
        <div className="panel absolute left-1/2 top-1/2 z-30 max-h-[92vh] w-[min(860px,96vw)] -translate-x-1/2 -translate-y-1/2 overflow-auto p-4 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-serif text-[15px] text-[#f1ddb0]">Fluidité</span>
            <button className="chip" onClick={() => setReleve(null)}>Fermer</button>
          </div>
          <table className="w-full select-text text-right tabular-nums">
            <thead><tr className="text-white/50"><th className="py-1 text-left font-normal">Vue</th><th className="font-normal">images/s</th><th className="font-normal">pire image</th><th className="font-normal">calcul</th>{releve.lignes[0]?.parts.map(([k]) => <th key={k} className="font-normal">{k}</th>)}<th className="font-normal">carte graphique</th><th className="font-normal">définition</th></tr></thead>
            <tbody>
              {releve.lignes.map((l) => (
                <tr key={l.nom} className="border-t border-white/10"><td className="py-1.5 text-left">{l.nom}</td><td>{l.ips.toFixed(1)}</td><td>{l.pire.toFixed(0)} ms</td><td>{l.calcul.toFixed(1)} ms</td>{l.parts.map(([k, ms]) => <td key={k} className="text-white/60">{ms.toFixed(1)}</td>)}<td>{l.carte === null ? "–" : l.carte.toFixed(1) + " ms"}</td><td>{l.definition}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 select-text space-y-0.5 leading-relaxed text-white/60">{releve.notes.map((n) => <div key={n}>{n}</div>)}</div>
        </div>
      )}

      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${showUI ? "opacity-100" : "opacity-0"}`}>
        {/* Bandeau discret haut-gauche : date, rythme, sources honnêtes */}
        <div data-ui className="absolute left-3 top-2 rounded-2xl bg-[#07060a]/35 px-3 py-2">
          <div className="font-serif text-[15px] tracking-[0.26em] text-[#e6cd96] drop-shadow">LA TERRE SOUS CLOCHE</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60 drop-shadow">
            <span>
              {date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} · {pad(date.getHours())}:{pad(date.getMinutes())}
            </span>
            <span className="text-[#e6cd96]/85">· {rateLabel(E)}</span>
            {focus !== "earth" && E && (
              <>
                <span className="rounded-full border border-[#c9a35c]/45 bg-black/50 px-2.5 py-0.5 text-[10px] text-[#f4dfb0]">
                  {focus === "system" ? "Orbite Terre–Lune (1:1)" : E.rig.earthrise ? "Lever de Terre · Limbe lunaire" : "La Lune (NASA LRO)"} · {E.moon.orbit.phaseNameFr} ({Math.round(E.moon.orbit.phaseFrac * 100)} %) · {Math.round(E.moon.orbit.distKm).toLocaleString("fr-FR")} km
                </span>
                <button
                  onClick={() => E.focusBody("earth")}
                  className="pointer-events-auto rounded-full border border-sky-400/50 bg-sky-500/20 px-3.5 py-2 text-xs text-sky-100"
                >
                  ← Retour sur Terre
                </button>
              </>
            )}
            {focus === "earth" && wMeta && (
              <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] text-white/75">
                {wMeta.status === "simulated"
                  ? "Météo simulée (non prévision)"
                  : E?.weatherMode === "sample"
                  ? "Exemple météo fabriqué (format GFS)"
                  : `${wMeta.status === "recorded" ? "Météo enregistrée" : "Météo directe"} · ${new Date(wMeta.dataTimeMs).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}
              </span>
            )}
            {focus === "earth" && E?.traffic.filter.enabled && (
              <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] text-white/75">
                {E.sourceMode === "simulated" ? "Trafic simulé" : E.sourceMode === "sample" ? "Exemple fabriqué (ADS-B / AIS)" : "Fichier importé (ADS-B / AIS)"} · {E.stats.air} vols · {E.stats.sea} navires
              </span>
            )}
            {E?.weatherTool && (
              <button
                onClick={() => { E.weatherTool = null; setTick((t) => t + 1); }}
                className="pointer-events-auto rounded-full border border-amber-400/60 bg-amber-500/25 px-2.5 py-0.5 text-[10px] text-amber-100"
              >
                Geste météo actif · quitter ✕
              </button>
            )}
            {E?.rig.dawnChaser && (
              <button
                onClick={() => E.setDawnChaser(false)}
                className="pointer-events-auto rounded-full border border-[#c9a35c]/60 bg-[#c9a35c]/25 px-2 py-0.5 text-[10px] text-[#f5e3ba]"
              >
                Chasseur d'Aube · quitter
              </button>
            )}
          </div>
        </div>

        {/* Cartes d'identité (avion / navire / aéroport / port) */}
        {selRec && E && (
          <VehicleCard
            rec={selRec}
            followMode={E.rig.followMode}
            isSimulated={E.activeSource.isSimulated}
            onFollow={(m) => E.setFollowMode(m)}
            onClose={() => E.clearSelection()}
          />
        )}
        {selHub && !selRec && E && (
          <HubCard
            details={selHub}
            onSelectVehicle={(id) => E.selectVehicle(id, true)}
            onFilterHub={(q) => {
              E.traffic.filter.hubFilter = q;
              E.poke();
              setTick((t) => t + 1);
            }}
            onClose={() => E.clearSelection()}
          />
        )}
        {selMission && focus === "moon" && E && (
          <MissionCard
            mission={selMission}
            distKm={E.moon.orbit.distKm}
            onDive={() => E.selectMission(selMission.id, true)}
            onEarthrise={() => E.enterEarthrise()}
            onClose={() => E.selectMission(null)}
          />
        )}

        {/* Barre inférieure unifiée (discrète, s'efface en contemplation & pendant le Tour du Monde) */}
        <div data-ui className={`absolute bottom-4 left-1/2 flex max-w-[96vw] -translate-x-1/2 gap-1 rounded-full border border-[#c9a35c]/25 bg-[#0d0b10]/68 p-1.5 backdrop-blur-md ${showUI ? "pointer-events-auto" : ""}`}>
          <Btn label="Planète entière" onClick={() => { if (E && E.rig.focus !== "earth") E.focusBody("earth"); else { E?.rig.releaseFollow(); E?.rig.home(); } setPanel(null); wake(); }}>
            <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 12h17M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
          </Btn>
          <Btn label="La Lune & missions" active={panel === "lune" || focus !== "earth"} onClick={() => open("lune")}>
            <Icon d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
          </Btn>
          <Btn label="Lieux" active={panel === "lieux"} onClick={() => open("lieux")}>
            <Icon d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11ZM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z" />
          </Btn>
          <Btn label="Trafic" active={panel === "trafic"} onClick={() => open("trafic")}>
            <Icon d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z" />
          </Btn>
          <Btn label="Météo" active={panel === "meteo" || E?.weatherVisuals.overlay !== "none"} onClick={() => open("meteo")}>
            <Icon d="M6.5 19h10.5a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.2 9.4 3.8 3.8 0 0 0 6.5 19ZM9 22l1-2M14 22l1-2" />
          </Btn>
          <Btn
            label="Tour du monde"
            active={tourRunning}
            onClick={() => {
              setPanel(null);
              E?.toggleTour();
              if (E?.tour.active) showToast("Tour du monde lancé — touchez l'écran pour reprendre la main");
            }}
          >
            <Icon d="M5 4l14 8-14 8V4Z" />
          </Btn>
          <Btn label="Temps" active={panel === "temps"} onClick={() => open("temps")}>
            <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3.5 2" />
          </Btn>
          <Btn label="Réglages" active={panel === "reglages"} onClick={() => open("reglages")}>
            <Icon d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" />
          </Btn>
          <Btn label="Photo HD" onClick={takePhoto}>
            <Icon d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
          </Btn>
          <Btn label="Contempler" onClick={() => { setPanel(null); setContemplate(true); contRef.current = true; setHint(false); }}>
            <Icon d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
          </Btn>
          <Btn label="Plein écran" onClick={fullscreen}>
            <Icon d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </Btn>
        </div>

        {hint && (
          <div className="absolute bottom-20 left-1/2 w-max max-w-[92vw] -translate-x-1/2 text-center text-xs text-white/60 drop-shadow">
            Ouvrez Météo pour plonger dans un cyclone · ▶ lance le Tour du Monde · touchez un avion ou navire pour le suivre
          </div>
        )}

        {panel && (
          <div className="panel pointer-events-auto absolute bottom-[76px] left-1/2 max-h-[calc(100%-150px)] w-[min(640px,94vw)] -translate-x-1/2 overflow-y-auto p-5 text-sm">
            {panel === "lieux" && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PLACES.map((p) => (
                  <button key={p.name} onClick={() => go(p)} className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2.5 text-left transition hover:border-[#c9a35c]/60 active:bg-[#c9a35c]/20">
                    <div className="font-serif text-[14px] text-[#f1ddb0]">{p.name}</div>
                    <div className="text-[11px] leading-snug text-white/50">{p.note}</div>
                  </button>
                ))}
              </div>
            )}

            {panel === "lune" && E && (
              <MoonPanel engine={E} onClose={() => setPanel(null)} onRefresh={() => setTick((t) => t + 1)} />
            )}

            {panel === "meteo" && E && (
              <WeatherPanel
                engine={E}
                onClose={() => setPanel(null)}
                onRefresh={() => setTick((t) => t + 1)}
                onToast={showToast}
              />
            )}

            {panel === "trafic" && E && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex gap-1.5">
                    {([["filtres", "Filtres & vues"], ["histoires", "Histoires cachées"], ["flux", "Flux réels (ADS-B / AIS)"]] as const).map(([id, l]) => (
                      <button key={id} className={`chip ${trafficTab === id ? "chip-on" : ""}`} onClick={() => setTrafficTab(id)}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-white/45">
                    {E.stats.air} vols · {E.stats.sea} navires
                  </span>
                </div>

                {trafficTab === "filtres" && (
                  <div className="space-y-3.5 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <button className={`chip ${E.traffic.filter.enabled ? "chip-on" : ""}`} onClick={() => { E.traffic.filter.enabled = !E.traffic.filter.enabled; E.poke(); setTick((t) => t + 1); }}>
                        {E.traffic.filter.enabled ? "Trafic affiché" : "Trafic masqué"}
                      </button>
                      <button className={`chip ${E.traffic.filter.air ? "chip-on" : ""}`} onClick={() => { E.traffic.filter.air = !E.traffic.filter.air; E.poke(); setTick((t) => t + 1); }}>
                        ● Ciel (or le jour, ivoire la nuit)
                      </button>
                      <button className={`chip ${E.traffic.filter.sea ? "chip-on" : ""}`} onClick={() => { E.traffic.filter.sea = !E.traffic.filter.sea; E.poke(); setTick((t) => t + 1); }}>
                        ● Mer (cyan)
                      </button>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        className={`rounded-xl border px-3 py-2 text-left transition ${E.traffic.densityMode ? "border-[#c9a35c] bg-[#c9a35c]/20" : "border-white/10 bg-white/[0.03]"}`}
                        onClick={() => { E.traffic.densityMode = !E.traffic.densityMode; if (E.traffic.densityMode) E.traffic.clearDensity(); E.poke(); setTick((t) => t + 1); }}
                      >
                        <div className="font-serif text-[13px] text-[#f1ddb0]">Mémoire de lumière</div>
                        <div className="text-[10px] text-white/50">Tisse peu à peu les densités</div>
                      </button>
                      <button
                        className={`rounded-xl border px-3 py-2 text-left transition ${E.settings.nightMode ? "border-[#c9a35c] bg-[#c9a35c]/20" : "border-white/10 bg-white/[0.03]"}`}
                        onClick={() => set("nightMode", !E.settings.nightMode)}
                      >
                        <div className="font-serif text-[13px] text-[#f1ddb0]">Nuit des lumières</div>
                        <div className="text-[10px] text-white/50">Seuls villes et trafic éclairent</div>
                      </button>
                      <button
                        className={`rounded-xl border px-3 py-2 text-left transition ${E.rig.dawnChaser ? "border-[#c9a35c] bg-[#c9a35c]/20" : "border-white/10 bg-white/[0.03]"}`}
                        onClick={() => { E.setDawnChaser(!E.rig.dawnChaser); setPanel(null); }}
                      >
                        <div className="font-serif text-[13px] text-[#f1ddb0]">Chasseur d'Aube</div>
                        <div className="text-[10px] text-white/50">Surfe sur le réveil du monde</div>
                      </button>
                    </div>

                    <div>
                      <div className="mb-1.5 text-white/55">Familles d'avions et de navires</div>
                      <div className="flex flex-wrap gap-1.5">
                        {FAMILY_LIST.map((f) => (
                          <button key={f} className={`chip ${E.traffic.filter.families[f] ? "chip-on" : "opacity-50"}`} onClick={() => toggleFamily(f)}>
                            {FAMILY_LABEL_FR[f]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-white/60">Altitude minimale des vols : {E.traffic.filter.minAltM.toLocaleString("fr-FR")} m</span>
                        <input
                          type="range" min={0} max={11500} step={500} value={E.traffic.filter.minAltM} className="slider"
                          onChange={(ev) => { E.traffic.filter.minAltM = Number(ev.target.value); E.poke(); setTick((t) => t + 1); }}
                        />
                      </label>
                      <label className="block">
                        <span className="text-white/60">Provenance / destination (IATA ou port)</span>
                        <div className="mt-1 flex gap-1.5">
                          <input
                            type="text"
                            placeholder="ex. CDG, JFK, Singapour…"
                            value={E.traffic.filter.hubFilter}
                            onChange={(ev) => { E.traffic.filter.hubFilter = ev.target.value.trim(); E.poke(); setTick((t) => t + 1); }}
                            className="w-full rounded-lg border border-white/15 bg-black/35 px-2.5 py-1 text-xs text-white outline-none focus:border-[#c9a35c]"
                          />
                          {E.traffic.filter.hubFilter && (
                            <button className="chip" onClick={() => { E.traffic.filter.hubFilter = ""; E.poke(); setTick((t) => t + 1); }}>✕</button>
                          )}
                        </div>
                      </label>
                    </div>
                  </div>
                )}

                {trafficTab === "histoires" && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(E.simSource.getStories() ?? []).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => {
                          const t = E.followStory(st.id);
                          if (t) showToast(`L'horloge avance jusqu'à son prochain vol : ${new Date(t).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`);
                          setPanel(null);
                        }}
                        className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2 text-left transition hover:border-[#c9a35c]/60"
                      >
                        <div className="flex items-center gap-1.5 font-serif text-[13px] text-[#f1ddb0]">
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${st.kind === "air" ? "bg-[#ffd27a]" : "bg-[#5ce0d8]"}`} />
                          {st.title}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-white/50">{st.tease}</div>
                      </button>
                    ))}
                  </div>
                )}

                {trafficTab === "flux" && (
                  <div className="space-y-3 text-xs leading-relaxed text-white/75">
                    <div className="flex flex-wrap gap-2">
                      <button className={`chip ${E.sourceMode === "simulated" ? "chip-on" : ""}`} onClick={() => { E.useSource("simulated"); setFeedMsg(""); }}>
                        Simulation mondiale (défaut)
                      </button>
                      <button className={`chip ${E.sourceMode === "sample" ? "chip-on" : ""}`} onClick={() => { E.useSource("sample"); setFeedMsg("Exemple fabriqué, au format ADS-B (OpenSky) + AIS, en cours de rejeu."); setPanel(null); }}>
                        Rejouer l'exemple ADS-B + AIS
                      </button>
                      <button className="chip" onClick={() => fileRef.current?.click()}>
                        Importer un JSON local…
                      </button>
                      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onImportFeed} />
                    </div>
                    {feedMsg && <div className="rounded-lg border border-[#c9a35c]/35 bg-[#c9a35c]/10 px-3 py-2 text-[#f3dfb2]">{feedMsg}</div>}
                    {E.feedDiag && (
                      <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] text-white/70">
                        <strong>Diagnostic :</strong> {E.feedDiag.objectsCount} objets · {E.feedDiag.ingested} relevés · {E.feedDiag.duplicatesDropped} doublons écartés.
                      </div>
                    )}
                    <p className="text-[11px] text-white/55">
                      Format OpenSky <code>/api/states/all</code> et AIS JSON. Aucun appel réseau par défaut et aucune clé embarquée.
                    </p>
                  </div>
                )}
              </div>
            )}

            {panel === "temps" && E && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button className={`chip ${E.clock.realtime ? "chip-on" : ""}`} onClick={() => { E.clock.now(); E.poke(); }}>Maintenant (×1)</button>
                  {RATES.map((x) => (
                    <button key={x.r} className={`chip ${!E.clock.realtime && E.clock.rate === x.r ? "chip-on" : ""}`} onClick={() => { E.clock.setRate(x.r); E.poke(); }}>{x.l}</button>
                  ))}
                </div>
                <label className="block">
                  <span className="text-white/60">Heure (locale de la tablette) — {pad(date.getHours())}:{pad(date.getMinutes())}</span>
                  <input type="range" min={0} max={1439} step={5} value={minutes} className="slider"
                    onChange={(e) => { const d = new Date(E.clock.time); d.setHours(0, Number(e.target.value), 0, 0); if (E.clock.realtime) E.clock.setRate(0); E.clock.set(d.getTime()); E.poke(); setTick((t) => t + 1); }} />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" value={dayStr} className="rounded-lg border border-white/15 bg-black/30 px-2 py-1 [color-scheme:dark]"
                    onChange={(e) => { if (!e.target.value) return; const d = new Date(E.clock.time); const [y, m, j] = e.target.value.split("-").map(Number); d.setFullYear(y, m - 1, j); if (E.clock.realtime) E.clock.setRate(60); E.clock.set(d.getTime()); E.poke(); }} />
                  {[["Équinoxe", 2, 20], ["Juin", 5, 21], ["Octobre", 9, 18], ["Décembre", 11, 21]].map(([l, m, j]) => (
                    <button key={l} className="chip" onClick={() => { const d = new Date(E.clock.time); d.setMonth(m as number, j as number); if (E.clock.realtime) E.clock.setRate(60); E.clock.set(d.getTime()); E.poke(); }}>{l}</button>
                  ))}
                </div>
              </div>
            )}

            {panel === "reglages" && E && (
              <div className="grid gap-x-8 sm:grid-cols-2">
                <div>
                  <Toggle label="Nuages" on={E.settings.clouds} onClick={() => set("clouds", !E.settings.clouds)} />
                  <Toggle label="Noms" on={E.settings.labels} onClick={() => set("labels", !E.settings.labels)} />
                  <Toggle label="Socle et cloche" on={E.settings.bell} onClick={() => set("bell", !E.settings.bell)} />
                  <Toggle label="Rotation lente" on={E.settings.spin} onClick={() => set("spin", !E.settings.spin)} />
                  <Toggle label="Effet miniature (flou des bords)" on={E.settings.dof} onClick={() => set("dof", !E.settings.dof)} />
                </div>
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-white/60">Relief : ×{E.stats.exag.toFixed(0)} ici</span>
                    <input type="range" min={0.2} max={1.8} step={0.05} value={E.settings.exag} className="slider" onChange={(e) => set("exag", Number(e.target.value))} />
                  </label>
                  <Toggle label="Son, météo & musique du voyage" on={sound} onClick={() => { if (sound) audio.current.stop(); else audio.current.start(); setSound(!sound); }} />
                  <label className="block">
                    <span className="text-white/60">Volume</span>
                    <input type="range" min={0} max={1} step={0.02} value={volume} className="slider" onChange={(e) => { setVolume(Number(e.target.value)); audio.current.setVolume(Number(e.target.value)); }} />
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-white/60">Finesse</span>
                    {[[0, "Auto"], [0.6, "Sobre"], [1, "Maximale"]].map(([v, l]) => (
                      <button key={l} className={`chip ${E.settings.quality === v ? "chip-on" : ""}`} onClick={() => set("quality", v as number)}>{l}</button>
                    ))}
                  </div>
                  <div className="text-[11px] text-white/40">{E.stats.fps.toFixed(0)} images/s · échelle {Math.round(E.stats.scale * 100)} % · {Math.round(E.stats.tris / 1000)}k tri.</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button className="chip" onClick={() => setPanel("credits")}>Données et crédits</button>
                    <button className="chip" title="Environ 40 secondes" onClick={() => void lancerMesure()}>Mesurer</button>
                  </div>
                </div>
              </div>
            )}

            {panel === "credits" && (
              <div className="space-y-2 text-[12px] leading-relaxed text-white/70">
                <div className="flex flex-wrap gap-2 pb-2">
                  <a className="chip" href={location.href.split("#")[0]} download="la-terre-sous-cloche.html">Télécharger le HTML</a>
                </div>
                {CREDITS.map(([t, d]) => (
                  <div key={t}>
                    <div className="font-serif text-[13px] text-[#f1ddb0]">{t}</div>
                    <div className="select-text">{d}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

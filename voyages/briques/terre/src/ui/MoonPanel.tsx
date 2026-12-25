import { useState } from "react";
import type { Engine } from "../engine";
import {
  LUNAR_MISSIONS,
  MISSION_CAT_COLOR,
  MISSION_CAT_LABEL,
  type LunarMission,
  type MissionCategory,
} from "../moon/missions";

const CATS: MissionCategory[] = ["apollo", "rover", "sample", "lander", "pioneer", "future"];
const hexStr = (n: number) => "#" + n.toString(16).padStart(6, "0");

export function MoonPanel({
  engine: E,
  onClose,
  onRefresh,
}: {
  engine: Engine;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const [filterSide, setFilterSide] = useState<"all" | "near" | "far">("all");
  const orb = E.moon.orbit;
  const focus = E.rig.focus;
  const ml = E.moon.missions;

  const list = LUNAR_MISSIONS.filter((m) => {
    if (!ml.visibleCats[m.category] || m.year > ml.maxYear) return false;
    if (filterSide === "near" && m.farSide) return false;
    if (filterSide === "far" && !m.farSide) return false;
    return true;
  });

  return (
    <div className="space-y-3.5 text-xs">
      {/* Vues principales : Lune / Système Terre-Lune / Lever de Terre / Retour Terre */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap gap-1.5">
          <button
            className={`chip ${focus === "moon" && !E.rig.earthrise ? "chip-on" : ""}`}
            onClick={() => { E.focusBody("moon"); onRefresh(); }}
          >
            Explorer la Lune
          </button>
          <button
            className={`chip ${focus === "system" ? "chip-on" : ""}`}
            onClick={() => { E.focusBody("system"); onClose(); }}
          >
            Orbite Terre–Lune (1:1)
          </button>
          <button
            className={`chip ${focus === "moon" && E.rig.earthrise ? "chip-on" : ""}`}
            onClick={() => { E.enterEarthrise(); onClose(); }}
          >
            Lever de Terre
          </button>
          {focus !== "earth" && (
            <button className="chip border-sky-400/45 text-sky-200" onClick={() => { E.focusBody("earth"); onClose(); }}>
              ← Retour sur Terre
            </button>
          )}
        </div>
      </div>

      {/* Éphémérides lunaires réelles (astronomy-engine) */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-white/[0.04] px-2.5 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/45">Phase réelle</div>
          <div className="font-medium text-[#f4e2ba]">{orb.phaseNameFr}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/45">Éclairement</div>
          <div className="font-medium text-[#f4e2ba]">{Math.round(orb.phaseFrac * 100)} %</div>
        </div>
        <div>
          <div className="text-[10px] text-white/45">Distance réelle</div>
          <div className="font-medium text-[#f4e2ba]">{Math.round(orb.distKm).toLocaleString("fr-FR")} km</div>
        </div>
        <div>
          <div className="text-[10px] text-white/45">Âge lunaison</div>
          <div className="font-medium text-[#f4e2ba]">{orb.ageDays.toFixed(1)} j</div>
        </div>
      </div>

      {/* Frise des 75 ans d'exploration (1959 -> 2026) */}
      <div>
        <div className="flex items-center justify-between text-white/60">
          <span>75 ans de missions lunaires : 1959 → <strong className="text-[#f4e2ba]">{ml.maxYear}</strong> ({list.length} sites)</span>
          <button
            className="text-[11px] text-[#f1ddb0] underline"
            onClick={() => { ml.showMarkers = !ml.showMarkers; E.poke(); onRefresh(); }}
          >
            {ml.showMarkers ? "Masquer balises" : "Afficher balises"}
          </button>
        </div>
        <input
          type="range"
          min={1959}
          max={2026}
          step={1}
          value={ml.maxYear}
          className="slider mt-0.5"
          onChange={(ev) => { ml.maxYear = Number(ev.target.value); E.poke(); onRefresh(); }}
        />
      </div>

      {/* Filtres par catégorie & hémisphère */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {CATS.map((cat) => (
            <button
              key={cat}
              className={`chip flex items-center gap-1.5 ${ml.visibleCats[cat] ? "chip-on" : "opacity-45"}`}
              onClick={() => { ml.visibleCats[cat] = !ml.visibleCats[cat]; E.poke(); onRefresh(); }}
            >
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: hexStr(MISSION_CAT_COLOR[cat]) }} />
              {MISSION_CAT_LABEL[cat]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([["all", "Toute la Lune"], ["near", "Face visible"], ["far", "Face cachée"]] as const).map(([k, l]) => (
            <button key={k} className={`chip ${filterSide === k ? "chip-on" : ""}`} onClick={() => setFilterSide(k)}>
              {l}
            </button>
          ))}
          <button
            className={`chip ${E.moon.showOrbit ? "chip-on" : ""}`}
            onClick={() => { E.moon.showOrbit = !E.moon.showOrbit; E.poke(); onRefresh(); }}
          >
            Tracé de l'orbite
          </button>
        </div>
      </div>

      {/* Grille des missions historiques */}
      <div className="grid max-h-[240px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
        {list.map((m) => (
          <button
            key={m.id}
            onClick={() => { E.selectMission(m.id, true); onClose(); }}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              E.selectedMissionId === m.id
                ? "border-[#c9a35c] bg-[#c9a35c]/22"
                : "border-white/8 bg-white/[0.035] hover:border-[#c9a35c]/55"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-serif text-[13px] text-[#f4e2ba]">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: hexStr(MISSION_CAT_COLOR[m.category]) }} />
                <span className="truncate">{m.name}</span>
              </div>
              <span className="shrink-0 text-[10px] text-white/55">{m.year}</span>
            </div>
            <div className="mt-0.5 truncate text-[10px] text-white/55">
              {m.agency} · {m.region}
              {m.farSide ? " · Face cachée" : ""}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MissionCard({
  mission: m,
  distKm,
  onDive,
  onEarthrise,
  onClose,
}: {
  mission: LunarMission;
  distKm: number;
  onDive: () => void;
  onEarthrise: () => void;
  onClose: () => void;
}) {
  const latStr = `${Math.abs(m.lat).toFixed(2)}° ${m.lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(m.lon).toFixed(2)}° ${m.lon >= 0 ? "E" : "O"}`;
  return (
    <div data-ui className="panel pointer-events-auto absolute bottom-[78px] right-4 max-h-[calc(100%-96px)] w-[min(355px,92vw)] overflow-y-auto p-4 text-xs text-[#efe6d4] shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: hexStr(MISSION_CAT_COLOR[m.category]) }} />
            <span className="font-serif text-[16px] text-[#f4e2ba]">{m.name}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-white/55">
            {m.dateFr} · {m.agency}
          </div>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="rounded-full px-2 py-0.5 text-white/50 hover:bg-white/10 hover:text-white">
          ✕
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
        <span className="rounded-full border border-[#c9a35c]/35 bg-[#c9a35c]/15 px-2 py-0.5 text-[#f4dfb0]">
          {m.highlight}
        </span>
        {m.farSide && (
          <span className="rounded-full border border-purple-300/35 bg-purple-400/15 px-2 py-0.5 text-purple-200">
            Face cachée
          </span>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-[11px]">
        <div>
          <div className="text-[10px] text-white/45">Site sélénographique</div>
          <div className="font-medium text-[#f4e2ba]">{m.region}</div>
          <div className="text-[10px] text-white/45">{latStr} · {lonStr}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-white/45">Distance à la Terre</div>
          <div className="font-medium text-[#f4e2ba]">{Math.round(distKm).toLocaleString("fr-FR")} km</div>
          <div className="text-[10px] text-white/45">≈ {(distKm / 299792.458).toFixed(2)} s-lumière</div>
        </div>
      </div>

      <p className="mt-2.5 font-serif text-[12px] leading-relaxed text-white/80">{m.summary}</p>

      <div className="card-actions mt-3 flex flex-wrap gap-1.5">
        <button className="chip chip-on" onClick={onDive}>
          Plonger sur la maquette
        </button>
        <button className="chip" onClick={onEarthrise}>
          Lever de Terre
        </button>
      </div>
    </div>
  );
}

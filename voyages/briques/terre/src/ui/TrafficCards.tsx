import { FAMILY_LABEL_FR, type HubDetails, type TrafficRecord } from "../traffic/types";

const PHASE_FR: Record<string, string> = {
  taxi: "Sur piste / roulage",
  climb: "Montée",
  cruise: "Croisière",
  descent: "Approche / descente",
  waiting: "En file d'attente / mouillage",
  underway: "En route",
  fishing: "En pêche sur haut-fond",
};

const pad = (n: number) => String(n).padStart(2, "0");

export function VehicleCard({
  rec,
  followMode,
  isSimulated,
  onFollow,
  onClose,
}: {
  rec: TrafficRecord;
  followMode: "none" | "side" | "top" | "cockpit";
  isSimulated: boolean;
  onFollow: (m: "none" | "side" | "top" | "cockpit") => void;
  onClose: () => void;
}) {
  const isAir = rec.kind === "air";
  const speedKmh = Math.round(rec.speed * 3.6);
  const speedKts = Math.round(rec.speed * 1.94384);
  const altFt = Math.round(rec.alt * 3.28084);
  const etaDate = rec.eta ? new Date(rec.eta) : null;

  return (
    <div data-ui className="panel pointer-events-auto absolute bottom-[78px] right-4 max-h-[calc(100%-96px)] w-[min(340px,92vw)] overflow-y-auto p-4 text-xs text-[#efe6d4] shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${isAir ? "bg-[#ffd27a]" : "bg-[#5ce0d8]"}`} />
            <span className="font-serif text-[16px] tracking-wide text-[#f4e2ba]">{rec.name}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-white/55">
            {FAMILY_LABEL_FR[rec.family]} · {rec.operator} · {rec.registration}
          </div>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="rounded-full px-2 py-0.5 text-white/50 hover:bg-white/10 hover:text-white">
          ✕
        </button>
      </div>

      {/* Statut de la source (transparent sur simulation vs flux interpolé/estimé) */}
      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
        <span className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-white/65">
          {isSimulated ? "Vol / navire simulé" : "Flux ADS-B / AIS"}
        </span>
        <span className="rounded-full border border-[#c9a35c]/30 bg-[#c9a35c]/10 px-2 py-0.5 text-[#ebd39e]">
          {PHASE_FR[rec.phase] ?? rec.phase}
        </span>
        {rec.estimated && (
          <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-amber-200">
            Position estimée · signal {rec.signalAgeSec ?? 0} s
          </span>
        )}
        {!rec.estimated && rec.interpolated && (
          <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-sky-200">
            Interpolé entre relevés
          </span>
        )}
      </div>

      {/* Origine -> Destination */}
      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
        <div className="min-w-0">
          <div className="font-serif text-[13px] text-[#f4e2ba]">{rec.origin}</div>
          <div className="truncate text-[10px] text-white/50">{rec.originName}</div>
        </div>
        <div className="text-white/35">→</div>
        <div className="min-w-0 text-right">
          <div className="font-serif text-[13px] text-[#f4e2ba]">{rec.destination}</div>
          <div className="truncate text-[10px] text-white/50">{rec.destName}</div>
        </div>
      </div>

      {/* Mesures */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
          <div className="text-[10px] text-white/45">{isAir ? "Altitude" : "Allure"}</div>
          <div className="font-medium text-[#f4e2ba]">
            {isAir ? `${Math.round(rec.alt).toLocaleString("fr-FR")} m` : `${speedKts} nds`}
          </div>
          {isAir && <div className="text-[9px] text-white/40">{altFt.toLocaleString("fr-FR")} ft</div>}
        </div>
        <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
          <div className="text-[10px] text-white/45">{isAir ? "Vitesse" : "Cap vrai"}</div>
          <div className="font-medium text-[#f4e2ba]">{isAir ? `${speedKmh} km/h` : `${Math.round(rec.heading)}°`}</div>
          <div className="text-[9px] text-white/40">{isAir ? `Cap ${Math.round(rec.heading)}°` : `${speedKmh} km/h`}</div>
        </div>
        <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
          <div className="text-[10px] text-white/45">Arrivée est.</div>
          <div className="font-medium text-[#f4e2ba]">
            {etaDate ? `${pad(etaDate.getHours())}:${pad(etaDate.getMinutes())}` : "—"}
          </div>
          <div className="text-[9px] text-white/40">{Math.round(rec.progress * 100)} %</div>
        </div>
      </div>

      {/* Réponse à la météo (contournement, attente, courant-jet, houle) */}
      {rec.weatherNote && (
        <div
          className={`mt-2.5 rounded-xl border px-3 py-1.5 text-[11px] leading-snug ${
            rec.weatherDiverted
              ? "border-amber-400/45 bg-amber-500/15 text-amber-100"
              : "border-sky-400/30 bg-sky-500/10 text-sky-100"
          }`}
        >
          {rec.weatherDiverted ? "⚠ " : "〰 "}
          {rec.weatherNote}
        </div>
      )}

      {/* Histoire cachée éventuelle */}
      {rec.story && (
        <div className="mt-2.5 rounded-xl border border-[#c9a35c]/30 bg-[#c9a35c]/10 px-3 py-2 font-serif text-[12px] italic leading-snug text-[#f5e3ba]">
          {rec.story}
        </div>
      )}

      {/* Accompagnement caméra */}
      <div className="card-actions mt-3 flex flex-wrap items-center gap-1.5">
        <button className={`chip ${followMode === "side" ? "chip-on" : ""}`} onClick={() => onFollow("side")}>
          À côté
        </button>
        <button className={`chip ${followMode === "top" ? "chip-on" : ""}`} onClick={() => onFollow("top")}>
          Au-dessus
        </button>
        <button className={`chip ${followMode === "cockpit" ? "chip-on" : ""}`} onClick={() => onFollow("cockpit")}>
          {isAir ? "Poste de pilotage" : "Passerelle"}
        </button>
        {followMode !== "none" && (
          <button className="chip text-amber-200" onClick={() => onFollow("none")}>
            Libérer
          </button>
        )}
      </div>
    </div>
  );
}

export function HubCard({
  details,
  onSelectVehicle,
  onFilterHub,
  onClose,
}: {
  details: HubDetails;
  onSelectVehicle: (id: string) => void;
  onFilterHub: (query: string) => void;
  onClose: () => void;
}) {
  const { hub, departures, arrivals } = details;
  const isAir = hub.kind === "air";
  return (
    <div data-ui className="panel pointer-events-auto absolute bottom-[78px] right-4 max-h-[65vh] w-[min(360px,92vw)] overflow-y-auto p-4 text-xs text-[#efe6d4] shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${isAir ? "bg-[#ffd27a]" : "bg-[#5ce0d8]"}`} />
            <span className="font-serif text-[16px] text-[#f4e2ba]">
              {isAir ? `${hub.name} (${hub.code})` : `Port de ${hub.name}`}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-white/55">
            {isAir ? `Aéroport · ${hub.country} · Piste ${Math.round(hub.runwayHdg ?? 0)}° · ${hub.elev} m` : `Port maritime · ${hub.country}`}
          </div>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="rounded-full px-2 py-0.5 text-white/50 hover:bg-white/10 hover:text-white">
          ✕
        </button>
      </div>

      <div className="mt-2.5 flex gap-2">
        <button className="chip" onClick={() => onFilterHub(isAir ? hub.code : hub.name)}>
          Isoler ce {isAir ? "carrefour" : "port"}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <div className="mb-1.5 font-serif text-[12px] text-[#e6cd96]">Départs ({departures.length})</div>
          <div className="space-y-1">
            {departures.slice(0, 6).map((e) => (
              <button
                key={e.id}
                onClick={() => onSelectVehicle(e.id)}
                className="block w-full rounded-lg bg-white/[0.04] px-2 py-1.5 text-left transition hover:bg-white/10"
              >
                <div className="flex justify-between font-medium text-[#f4e2ba]">
                  <span className="truncate">{e.name}</span>
                  <span className="ml-1 text-[10px] text-white/55">{e.otherCode}</span>
                </div>
                <div className="truncate text-[10px] text-white/50">→ {e.otherName} · {e.status}</div>
              </button>
            ))}
            {departures.length === 0 && <div className="text-[11px] text-white/40">Aucun départ actif</div>}
          </div>
        </div>
        <div>
          <div className="mb-1.5 font-serif text-[12px] text-[#e6cd96]">Arrivées ({arrivals.length})</div>
          <div className="space-y-1">
            {arrivals.slice(0, 6).map((e) => (
              <button
                key={e.id}
                onClick={() => onSelectVehicle(e.id)}
                className="block w-full rounded-lg bg-white/[0.04] px-2 py-1.5 text-left transition hover:bg-white/10"
              >
                <div className="flex justify-between font-medium text-[#f4e2ba]">
                  <span className="truncate">{e.name}</span>
                  <span className="ml-1 text-[10px] text-white/55">{e.otherCode}</span>
                </div>
                <div className="truncate text-[10px] text-white/50">← {e.otherName} · {e.status}</div>
              </button>
            ))}
            {arrivals.length === 0 && <div className="text-[11px] text-white/40">Aucune arrivée active</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Relevé de fluidité (environ 40 s) : cinq vues, puis un tableau. Rien n'est lu dans la carte graphique ni envoyé nulle part. */
import type { Engine } from "../engine";

export interface Ligne {
  nom: string;
  ips: number;
  pire: number;
  calcul: number;
  definition: string;
  /** Part de chaque poste dans le calcul (ms par image) */
  parts: [string, number][];
  /** Durée du dessin dans la carte graphique (ms), si le navigateur la donne */
  carte: number | null;
}
export interface Releve {
  lignes: Ligne[];
  notes: string[];
}

const erreurs: string[] = [];
window.addEventListener("error", (e) => void erreurs.push(e.message || "ressource non chargée"));
window.addEventListener("unhandledrejection", (e) => void erreurs.push(String(e.reason)));
const attendre = (s: number) => new Promise<void>((ok) => setTimeout(ok, s * 1000));

/** Compte les images pendant `duree` secondes ; `pas` fait vivre la vue. */
function compter(E: Engine, nom: string, duree: number, pas: (dt: number) => void): Promise<Ligne> {
  return new Promise((ok) => {
    let debut = 0;
    let avant = 0;
    let n = 0;
    let pire = 0;
    let calcul = 0;
    E.onFrame = (ms) => void (calcul += ms);
    E.parts = {};
    E.gpu = { ms: 0, n: 0 };
    const image = (t: number) => {
      if (!debut) debut = avant = t;
      else {
        n++;
        pire = Math.max(pire, t - avant);
        pas((t - avant) / 1000);
        avant = t;
      }
      if (t - debut < duree * 1000) return void requestAnimationFrame(image);
      E.onFrame = null;
      const P = E.parts ?? {};
      E.parts = null;
      const parts = ["trafic", "météo", "relief", "noms", "dessin", "divers"].map((k): [string, number] => [k, (P[k] ?? 0) / Math.max(1, n)]);
      ok({ parts, carte: E.gpu.n ? E.gpu.ms / E.gpu.n : null, nom, ips: (n * 1000) / Math.max(1, t - debut), pire, calcul: calcul / Math.max(1, n), definition: E.definition });
    };
    requestAnimationFrame(image);
  });
}

export async function mesurer(E: Engine, dire: (s: string) => void): Promise<Releve> {
  const rig = E.rig;
  const garde = { t: E.clock.time, r: E.clock.rate, reel: E.clock.realtime, spin: E.settings.spin, lat: rig.lat, lon: rig.lon };
  const debutErreurs = erreurs.length;
  const lignes: Ligne[] = [];
  if (E.tour.active) E.tour.stop(E);
  E.clearSelection();
  if (rig.focus !== "earth") E.focusBody("earth");
  E.settings.spin = false;
  E.measuring = true;
  if (E.clock.realtime || E.clock.rate === 0) E.clock.setRate(60);
  try {
    dire("1/6 · la planète");
    rig.home();
    await attendre(2.6);
    lignes.push(await compter(E, "La planète tourne", 4.5, (dt) => void (rig.lon -= dt * 14)));

    dire("2/6 · la plongée");
    rig.flyTo(46, 8, 0.2, 0, 4.2);
    lignes.push(await compter(E, "Plongée vers les Alpes", 5, () => {}));

    dire("3/6 · le trafic");
    rig.flyTo(50.6, 1.2, 0.12, 0, 1.6);
    await attendre(2);
    lignes.push(await compter(E, "Trafic de près", 4.5, (dt) => void (rig.bearing += dt * 10)));

    dire("4/6 · la tempête");
    const T = E.activeWeather.getStorms();
    const s = T.find((x) => x.tropical) ?? T[0];
    if (s) {
      E.flyToStorm(s);
      await attendre(2.6);
      lignes.push(await compter(E, s.tropical ? "Cyclone" : "Dépression", 4.5, (dt) => void (rig.bearing += dt * 8)));
    }

    dire("5/6 · la Lune");
    E.focusBody("moon");
    await attendre(1);
    lignes.push(await compter(E, "La Lune", 4, (dt) => void (rig.lon -= dt * 12)));

    dire("6/6 · la vue immobile");
    E.focusBody("earth");
    E.clock.setRate(0);
    E.measuring = false;
    await attendre(3.6);
    let redessins = 0;
    E.onFrame = () => void redessins++;
    await attendre(2);
    E.onFrame = null;
    const neuves = erreurs.slice(debutErreurs);
    return {
      lignes,
      notes: [
        `Préparation : ${(E.preparationMs / 1000).toFixed(1)} s · écran ${innerWidth} × ${innerHeight}, densité ${devicePixelRatio.toFixed(2)} · finesse ${E.settings.quality ? "fixée" : "automatique"}`,
        `Vue immobile, en pause : ${redessins} image${redessins > 1 ? "s" : ""} redessinée${redessins > 1 ? "s" : ""} en 2 s`,
        `Carte graphique : ${E.gpuName}`,
        erreurs.length ? `Erreurs : ${erreurs.length}, dont ${neuves.length} pendant la mesure — ${erreurs[erreurs.length - 1].slice(0, 160)}` : "Erreurs : aucune",
      ],
    };
  } finally {
    E.measuring = false;
    E.onFrame = null;
    E.parts = null;
    E.settings.spin = garde.spin;
    if (rig.focus !== "earth") E.focusBody("earth");
    E.followedStormId = null;
    rig.setFocus("earth", Math.max(-30, Math.min(35, garde.lat)), garde.lon);
    E.clock.set(garde.t);
    if (garde.reel) E.clock.now();
    else E.clock.setRate(garde.r);
    E.poke();
  }
}

/**
 * HORLOGE COMMUNE de la planète : Soleil, Lune, saisons, météo et objets mobiles la lisent tous.
 * Manches 2 et 3 : ne jamais utiliser Date.now() pour simuler ; utiliser clock.time (ms UTC).
 */
export class SimClock {
  time = Date.now();
  rate = 1; // secondes simulées par seconde réelle (0 = arrêtée)
  realtime = true;

  tick(dt: number) {
    if (this.realtime) this.time = Date.now();
    else this.time += dt * 1000 * this.rate;
  }
  setRate(r: number) {
    this.rate = r;
    this.realtime = false;
  }
  set(ms: number) {
    this.time = ms;
    this.realtime = false;
  }
  now() {
    this.realtime = true;
    this.rate = 1;
    this.time = Date.now();
  }
  /** jours écoulés depuis le 1er janvier 2000 */
  get days() {
    return (this.time - 946728000000) / 86400000;
  }
  /** 0 = plein hiver boréal (mi-janvier), 1 = plein été boréal (mi-juillet) */
  get season() {
    const d = new Date(this.time);
    const doy = (this.time - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
    return 0.5 - 0.5 * Math.cos((2 * Math.PI * (doy - 16)) / 365.25);
  }
  /** pic d'automne boréal (mi-octobre) 0..1 */
  get autumn() {
    const d = new Date(this.time);
    const doy = (this.time - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
    return Math.max(0, 1 - Math.abs(doy - 290) / 45);
  }
}

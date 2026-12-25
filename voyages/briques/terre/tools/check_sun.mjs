// Vérifie le modèle solaire du rendu (point subsolaire) contre SearchRiseSet et l'almanach.
import * as A from "astronomy-engine";
const D = Math.PI / 180;
function sub(ms) {
  const t = A.MakeTime(new Date(ms));
  const s = A.SphereFromVector(A.RotateVector(A.Rotation_EQJ_EQD(t), A.GeoVector(A.Body.Sun, t, true)));
  return { lat: s.lat, lon: (((s.lon - A.SiderealTime(t) * 15 + 540) % 360) + 360) % 360 - 180 };
}
const elev = (ms, la, lo) => { const s = sub(ms); return Math.asin(Math.sin(la*D)*Math.sin(s.lat*D) + Math.cos(la*D)*Math.cos(s.lat*D)*Math.cos((lo-s.lon)*D)) / D; };
function cross(start, la, lo, up) {
  let prev = elev(start, la, lo) + 0.833;
  for (let m = 1; m < 1440; m++) {
    const v = elev(start + m*60000, la, lo) + 0.833;
    if (up ? prev < 0 && v >= 0 : prev >= 0 && v < 0) return start + (m - 1 + prev/(prev - v))*60000;
    prev = v;
  }
}
const cities = [["Paris", 48.8566, 2.3522, "Europe/Paris"], ["Quito", -0.18, -78.47, "America/Guayaquil"], ["Tromsø", 69.65, 18.96, "Europe/Oslo"], ["Sydney", -33.87, 151.21, "Australia/Sydney"]];
for (const [n, la, lo, tz] of cities) for (const day of ["2026-03-20", "2026-06-21", "2026-12-21"]) {
  const start = Date.parse(day + "T00:00:00Z") - lo/15*3600000;
  const f = (ms) => ms ? new Date(ms).toLocaleTimeString("fr-FR", { timeZone: tz, hour: "2-digit", minute: "2-digit" }) : "—";
  const r = cross(start, la, lo, true), s = cross(start, la, lo, false);
  const obs = new A.Observer(la, lo, 0);
  const ref = A.SearchRiseSet(A.Body.Sun, obs, 1, new Date(start), 1);
  const dur = r && s ? ((s - r)/3600000).toFixed(2) + " h" : elev(start + 43200000, la, lo) > 0 ? "jour polaire" : "nuit polaire";
  console.log(n.padEnd(8), day, "lever", f(r), "coucher", f(s), dur, ref && r ? "écart réf. " + ((r - ref.date.getTime())/60000).toFixed(1) + " min" : "");
}

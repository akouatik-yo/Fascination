/* Contrôle du modèle de plaque : plaque arrêtée, constante, inversée ; bilan de matière ; transport exact ; rejeu.
   node voyages/briques/iles/verif-plaque.mjs */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const ICI = path.dirname(new URL(import.meta.url).pathname);
const g = { window: null, btoa, atob, console }; g.window = g; vm.createContext(g);
for (const f of ['il-noyau.js', 'il-plaque.js']) vm.runInContext(fs.readFileSync(path.join(ICI, f), 'utf8'), g, { filename: f });
const IL = g.IL, N = IL.noyau;
let echecs = 0;
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
const lancer = (etapes, graine = 7) => { const H = IL.plaque.histoire({ graine }); for (const [n, vx, vz] of etapes) { H.consigne(vx, vz, 1, 0); H.pas(n); } return H; };
/* volcans repérés dans le monde */
const monde = (m) => m.sommets().map((v) => ({ x: v.px + m.dx, z: v.pz + m.dz, age: m.t - v.t0, h: v.sommet, v }));
const bilan = (m, nom) => {
  const v = m.volumes(), b = m.bilan;
  const e1 = Math.abs(v.roche - (b.source - b.erode)) / b.source, e2 = Math.abs(v.sable - b.redepose) / Math.max(1, b.redepose), e3 = Math.abs(v.corail - b.corail) / Math.max(1, b.corail);
  dire(e1 < 2e-3 && e2 < 1e-2 && e3 < 1e-2, nom + ' : bilan roche = source − érosion (écart ' + (e1 * 100).toFixed(3) + ' %), sable et corail comptés');
};

console.log('Plaque arrêtée');
let m = lancer([[200, 0, 0]]).modele, s = monde(m);
dire(s.length === 1, 'un seul volcan (' + s.length + ')');
dire(Math.hypot(s[0].x, s[0].z) < 30, 'il reste à l’aplomb de la source (' + Math.hypot(s[0].x, s[0].z).toFixed(0) + ' km)');
dire(s[0].h > 1000, 'il dépasse largement la mer (' + s[0].h.toFixed(0) + ' m)');
bilan(m, 'arrêtée');

console.log('Plaque constante : 75 km/Ma vers le nord-nord-ouest');
const vx = -28.1, vz = -69.5;
m = lancer([[300, vx, vz]]).modele; s = monde(m);
dire(s.length >= 4 && s.length <= 7, s.length + ' grands volcans bien séparés');
const ux = vx / 75, uz = vz / 75;
const travers = s.map((p) => Math.abs(p.x * uz - p.z * ux)), long = s.map((p) => p.x * ux + p.z * uz);
dire(Math.max(...travers) < 45, 'alignés sur la direction de la plaque (écart maximal ' + Math.max(...travers).toFixed(0) + ' km)');
const n = s.length, ma = s.reduce((a, p) => a + p.age, 0) / n, ml = long.reduce((a, b) => a + b, 0) / n;
let sxy = 0, sxx = 0; s.forEach((p, i) => { sxy += (p.age - ma) * (long[i] - ml); sxx += (p.age - ma) ** 2; });
dire(Math.abs(sxy / sxx - 75) < 9, 'la distance croît avec l’âge : ' + (sxy / sxx).toFixed(1) + ' km par Ma retrouvés (75 imposés)');
dire(s.slice().sort((a, b) => a.age - b.age).every((p, i, t) => !i || p.h < t[i - 1].h), 'd’un édifice au suivant, le plus vieux est le plus bas (' + s.map((p) => p.age.toFixed(1) + ' Ma : ' + p.h.toFixed(0) + ' m').join(' ; ') + ')');
bilan(m, 'constante');

console.log('Plaque inversée');
const H = lancer([[200, vx, vz], [170, -vx, -vz]]); m = H.modele; s = monde(m);
dire(Math.abs(m.dx - vx * 0.6) < 0.1 && Math.abs(m.dz - vz * 0.6) < 0.1, 'déplacement net : 4 Ma aller, 3,4 Ma retour');
const retour = s.filter((p) => p.age < 3.3);
dire(retour.every((p) => Math.abs(p.x * uz - p.z * ux) < 45) && retour.some((p) => p.v.px * ux + p.v.pz * uz < -60), 'les volcans du retour repoussent sur l’ancienne chaîne');
bilan(m, 'inversée');

console.log('Hauteurs');
/* la plus haute maille, partout, pour plusieurs histoires (dont le demi-tour) */
let haut = -1e9;
for (const et of [[[220, vx, vz], [170, -vx, -vz]], [[280, -63, -40]], [[220, 0, 0]]]) {
  const c = N.champ({ l: 600, h: 600, cote: 1500, x0: -600000, z0: -600000 }); lancer(et).modele.champ(c);
  for (let k = 0; k < c.l * c.h; k++) haut = Math.max(haut, N.altitude(c, k));
}
dire(haut < 4400, 'plaque droite, arrêtée ou demi-tour : aucune maille ne dépasse 4 400 m (' + haut.toFixed(0) + ' m)');
{
  const Hc = IL.plaque.histoire({ graine: 7 }); Hc.consigne(-40, -57, 1.1, 0.9); Hc.pas(320);
  const c = N.champ({ l: 600, h: 600, cote: 1500, x0: -700000, z0: -700000 }); Hc.modele.champ(c); let h = -1e9;
  for (let k = 0; k < c.l * c.h; k++) h = Math.max(h, N.altitude(c, k));
  dire(h < 4400, 'source capricieuse : aucune maille au-dessus de 4 400 m (' + h.toFixed(0) + ' m)');
}
console.log('Repères réels (chaîne d’Hawaï)');
/* Âges K-Ar des laves : D. A. Clague et G. B. Dalrymple, « The Hawaiian-Emperor volcanic chain », USGS Professional Paper 1350,
   chap. 1, 1987. Altitudes : State of Hawaii Data Book, table des sommets. Kauai 5,1 Ma, 1 598 m ; Niihau 4,9 Ma, 390 m ;
   Nihoa 7,2 Ma, 275 m ; Necker 10,3 Ma, 84 m ; La Perouse (atoll de French Frigate Shoals) environ 12 Ma, 37 m ;
   Midway 27,7 Ma, atoll. Les bornes en sont tirées : on corrige le modèle, pas la borne.
   Âge du modèle : depuis la naissance du volcan (celui que montre la carte), ce qui est plus sévère que l'âge des laves. */
const PLUS_HAUT = 1600, PLUS_BAS = 275;
/* histoires des départs (il-archipel.js) : [pas, cap en degrés, km/Ma, débit, caprices] */
const depart = (script) => { const H = IL.plaque.histoire({ graine: 7 }); for (const [n, cap, v, q, va] of script) { const a = cap * Math.PI / 180; H.consigne(v * Math.sin(a), -v * Math.cos(a), q, va); H.pas(n); } return H.modele; };
/* chaque édifice sur la carte entière : sa plus haute maille, et la plus haute sans compter le corail */
const edifices = (mo) => {
  const c = N.champ({ l: 700, h: 900, cote: 1500, x0: -700000, z0: -1100000 }); mo.champ(c);
  const t = mo.sommets().filter((v) => v.V > 3000).map((v) => ({ v, age: mo.t - v.t0, eteint: mo.t - v.t1, h: -1e9, roc: -1e9 }));
  for (let k = 0; k < c.l * c.h; k++) {
    if (c.roche[k] + c.recif[k] < 50) continue;
    const x = (c.x0 + (k % c.l) * c.cote) / 1000 - mo.dx, z = (c.z0 + ((k / c.l) | 0) * c.cote) / 1000 - mo.dz; let b = null, d = 75;
    for (const o of t) { const e = Math.hypot(x - o.v.px, z - o.v.pz); if (e < d) { d = e; b = o; } }
    if (b) { const alt = N.altitude(c, k); b.h = Math.max(b.h, alt); b.roc = Math.max(b.roc, alt - c.recif[k]); }
  }
  return t;
};
for (const [nom, script] of [['la chaîne', [[310, 338, 75, 1, 0]]], ['la source capricieuse', [[320, 325, 70, 1.1, 0.9]]], ['le coude', [[190, 2, 80, 1, 0], [160, 286, 75, 1, 0]]]]) {
  const t = edifices(depart(script)), vieux = t.filter((p) => p.age >= 4 && p.eteint > 1), mur = t.filter((p) => p.age >= 5 && p.age <= 6.5 && p.eteint > 1);
  const dit = (l) => l.map((p) => p.age.toFixed(1) + ' Ma : ' + p.h.toFixed(0) + ' m').join(' ; ');
  dire(vieux.length > 0 && vieux.every((p) => p.h <= PLUS_HAUT), nom + ' : aucun édifice éteint de 4 Ma ou plus au-dessus de Kauai, ' + PLUS_HAUT + ' m (' + dit(vieux) + ')');
  if (mur.length) dire(mur.every((p) => p.h >= PLUS_BAS), nom + ' : entre 5 et 6,5 Ma, pas plus bas que Nihoa, ' + PLUS_BAS + ' m (' + dit(mur) + ')');
}
{
  const t = edifices(depart([[600, 332, 45, 0.4, 0.3]])), noyes = t.filter((p) => p.h > -5 && p.roc < -50);
  dire(noyes.length >= 1 && noyes.every((p) => p.age >= 9), '« les monts noyés » : de vrais récifs sans sommet, et seulement vers 10 Ma et au-delà (' + noyes.map((p) => p.age.toFixed(1) + ' Ma : récif à ' + p.h.toFixed(0) + ' m, roche à ' + p.roc.toFixed(0) + ' m').join(' ; ') + ')');
}
console.log('Transport et rejeu');
m = lancer([[100, vx, vz]]).modele;
const v0 = m.volcans[0], p = [v0.px, v0.pz], a0 = m.altitudePlaque(...p);
const av = [p[0] + m.dx, p[1] + m.dz]; m.q = 0; m.pas(5);
dire(Math.abs((p[0] + m.dx) - av[0] - vx * 0.1) < 1e-6 && Math.abs((p[1] + m.dz) - av[1] - vz * 0.1) < 1e-6, 'un point de la plaque avance exactement avec elle');
dire(Math.abs(m.altitudePlaque(...p) - a0) < 400, 'et son relief ne s’étale pas (' + a0.toFixed(0) + ' → ' + m.altitudePlaque(...p).toFixed(0) + ' m)');
const A = lancer([[150, vx, vz], [60, 40, -30]]);
const B = IL.plaque.rejouer(JSON.parse(JSON.stringify(A.etat(false))));
let t1 = performance.now(); const texte = JSON.stringify(A.etat()); const D = IL.plaque.rejouer(JSON.parse(texte)); const reprise = performance.now() - t1;
A.pas(12); D.pas(12); B.pas(12);
const c1 = N.champ({ l: 128, h: 128, cote: 4000 }), c2 = N.champ({ l: 128, h: 128, cote: 4000 });
A.modele.champ(c1); B.modele.champ(c2);
let diff = 0; for (const k of N.COUCHES) for (let i = 0; i < c1[k].length; i++) if (c1[k][i] !== c2[k][i]) diff++;
dire(diff === 0, 'mêmes consignes, même archipel au bit près (' + diff + ' écarts)');
D.modele.champ(c2); diff = 0; for (const k of N.COUCHES) for (let i = 0; i < c1[k].length; i++) if (c1[k][i] !== c2[k][i]) diff++;
dire(diff === 0, 'point de contrôle : reprise exacte, puis même suite (' + diff + ' écarts, ' + reprise.toFixed(0) + ' ms aller-retour, ' + (texte.length / 1024).toFixed(0) + ' Ko)');
console.log('  grilles : ' + (A.modele.octets() / 1048576).toFixed(0) + ' Mo');
console.log(echecs ? echecs + ' échec(s)' : 'tout est bon');
process.exit(echecs ? 1 : 0);

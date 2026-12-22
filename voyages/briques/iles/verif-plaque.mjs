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
const sousLEau = s.filter((p) => p.h < -50).length, ras = s.filter((p) => p.h < 40).length;
dire(sousLEau >= 1 || ras >= 2, 'des édifices anciens sont revenus au ras ou sous la mer (' + s.map((p) => p.age.toFixed(1) + ' Ma : ' + p.h.toFixed(0) + ' m').join(' ; ') + ')');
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

// La goutte de rosée et la roue qui attend : tout le calcul, sans navigateur.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const RO = require('./ro-rosee.js'); require('./ro-attend.js');
const R = RO.rosee, A = RO.attend, T = 2 * Math.PI;
let n = 0, faux = 0;
const ok = (x, mot) => { n++; if (!x) { faux++; console.error('FAUX : ' + mot); } };
const pres = (a, b, e, mot) => ok(Math.abs(a - b) <= e, mot + ' (' + a + ' ≠ ' + b + ')');

/* ---- la goutte : Young-Laplace ---- */
const f = R.pendantes(1.9), v = f.at(-1).vol, tate = T * 1.9 * R.CAP * R.CAP;
ok(f.length > 40, 'famille de gouttes pendantes');
ok(f.every((q, i) => !i || q.vol > f[i - 1].vol), 'volumes croissants');
ok(v > 0.55 * tate && v < 0.75 * tate, 'plus grosse goutte : la loi de Tate corrigée (Harkins, 0,6 à 0,7)');
for (const q of [f[5], f[30], f.at(-1)]) pres(q.L.at(-1)[0], 1.9, 0.12, 'la goutte tient au bord du bec');
const p = R.posee(v * 0.96, 2.45);
pres(p.vol, v * 0.96, v * 0.03, 'goutte posée : même eau');
pres(p.L.at(-1)[2], 2.45, 0.05, 'angle de contact');
ok(p.L.at(-1)[1] < 2 * Math.cbrt(3 * p.vol / (4 * Math.PI)), 'la pesanteur aplatit la goutte');
const pts = R.points(p, 40, false); ok(pts[0][1] < pts[40][1], 'profil donné de bas en haut (normales vers dehors)');

/* ---- le cycle d'une nuit ---- */
ok(R.CYCLE.duree >= 300 && R.CYCLE.duree <= 420, 'cycle de 5 à 7 minutes');
ok(R.aube(100) === 0 && R.aube(350) === 1, 'nuit puis aube');
ok(R.volume(100) === 0 && R.volume(R.CYCLE.chute - 0.01) > 0.98, 'la goutte grossit jusqu’à la limite');
ok(R.allure(R.CYCLE.fige + 4) < 0.01 && R.allure(100) === 1, 'tout s’arrête pour regarder');
ok(R.etatGoutte(R.CYCLE.chute + 1).o[1] < R.BEC[1], 'elle tombe');
ok(R.etatGoutte(R.CYCLE.chute - 0.01).o[1] > R.nervure(R.FEUILLE.chute)[1] + 20, 'le bec est bien au-dessus de la feuille');
pres(R.nervure(R.FEUILLE.chute)[0], R.BEC[0], 6, 'le bec est à l’aplomb du point de chute'); pres(R.nervure(R.FEUILLE.chute)[2], R.BEC[2], 8, 'aplomb en profondeur');
ok(R.etatGoutte(R.CYCLE.duree - 0.01) === null, 'elle s’évapore');
const bas = R.plusBas(); ok(bas > 0.2 && bas < R.FEUILLE.chute, 'le creux est en contrebas du point de chute');
pres(R.roulis(20).u, bas, 0.002, 'elle roule jusqu’au creux');
for (let t = R.CYCLE.naissance + 1; t < R.CYCLE.evapore; t += 0.37) { const g = R.etatGoutte(t); if (g) ok(g.pts.every((q) => Number.isFinite(q[0] + q[1])) && g.o.every(Number.isFinite), 'goutte finie à ' + t); }

/* ---- les rouages de la machine de nuit ---- */
const W = R.rouages(11, 92);
ok(W.length === 92, '92 roues');
for (const [i, q] of W.entries()) {
  if (q.mere < 0) continue; const m = W[q.mere];
  if (q.arbre) { ok(q.x === m.x && q.y === m.y && q.k === m.k, 'même arbre ' + i); continue; }
  pres(Math.hypot(q.x - m.x, q.y - m.y), R.MODULE * (q.z + m.z) / 2, 1e-9, 'entraxe ' + i);
  pres(q.k * q.z, -m.k * m.z, 1e-9, 'mêmes dents à la seconde ' + i);
  for (const t of [0, 1.7, 40]) { const phi = Math.atan2(-(q.x - m.x), q.y - m.y), fa = (phi - (m.a0 + m.k * t)) * m.z / T, fb = (phi + Math.PI - (q.a0 + q.k * t)) * q.z / T; pres((((fa + fb) % 1) + 1) % 1, 0.5, 1e-6, 'une dent dans un creux ' + i); }
}
/* la chaîne sans fin */
const C = R.CHAINE;
ok(C.n === Math.round(C.L / C.pas), 'un nombre entier de maillons');
for (let s = 0; s < C.L; s += 3.7) { const a = R.surChaine(s), b = R.surChaine(s + 0.5); ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6, 'chaîne continue à ' + s); }

/* ---- la roue qui attend ---- */
for (let k = 1; k <= A.N; k++) pres(A.periode(k) / A.periode(k - 1), 50, 1e-9, 'cinquante fois plus lente ' + k);
pres(A.periode(2), 60, 1e-9, 'la troisième (volant compris) est une trotteuse');
ok(A.periode(A.N) > 1e10 * 3.156e7, 'la dernière fera son tour bien après le Soleil');
for (let k = 1; k <= A.N; k++) {
  const s = A.station(k), av = A.station(k - 1 || 1);
  if (k > 1) { ok(s.yv === av.y, 'la vis est à la hauteur de la roue précédente ' + k); }
  pres(Math.abs(s.yv - s.y), 50 * A.MODULE / 2 + 14, 1e-9, 'entraxe vis-roue ' + k);
  for (const th of [0, 0.013, 0.4, 2.9, 17]) { const d = Math.abs(A.creux(th, s.dessus) - A.filet(A.angleVis(th), s.dessus)); pres(Math.min(d, A.PAS - d), 0, 1e-6, 'le filet est dans le creux ' + k); }
}
pres(A.angle(T * 50, 1), -T, 1e-9, 'un tour de la première');
pres(A.atomes(600), 4.18e-7, 0.05e-7, 'chemin de la dernière roue en dix minutes, en atomes');
ok(A.MOTS.length === A.N + 1, 'une plaque par mobile');
ok(A.duree(1.2) === '1,2 seconde' && A.duree(60) === '1 minute' && A.duree(A.periode(12)) === '186 milliards d’années', 'les temps dits');
console.log((faux ? faux + ' FAUX sur ' : 'tout juste : ') + n + ' vérifications ; dernière roue : ' + A.duree(A.periode(12)) + ', en dix minutes ' + A.dire(A.atomes(600)) + ' atome ; plus grosse goutte ' + v.toFixed(1) + ' mm³ (Tate ' + tate.toFixed(1) + ')');
if (faux) process.exitCode = 1;

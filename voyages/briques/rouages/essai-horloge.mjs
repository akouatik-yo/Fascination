/* Preuves de la grande horloge, dans Node : node essai-horloge.mjs
   Collisions, entraxes, engrènement, lectures comparées à des calculs astronomiques indépendants, calendrier rejoué, modifications, coût. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const RO = require('./ro-moteur.js'); require('./ro-horloge.js');
const TAU = 2 * Math.PI, RAD = Math.PI / 180;
let echecs = 0; const ok = (c, texte) => { console.log((c ? '  ok    ' : '  ÉCHEC ') + texte); if (!c) echecs++; };
let t0 = Date.now(); const meca = RO.horloge.grande(); const duree = Date.now() - t0; const m = RO.moteur.creer(meca);
const P = new Map(meca.pieces.map((p) => [p.id, p])), A = new Map(meca.arbres.map((a) => [a.id, a]));
const dentees = meca.pieces.filter((p) => ['roue', 'pignon', 'echappement', 'conique', 'rochet'].includes(p.type) && p.id !== 'satellite');
console.log('\n1. La machine');
ok(dentees.length >= 90, dentees.length + ' roues et pignons, ' + meca.pieces.length + ' pièces, ' + meca.arbres.length + ' arbres ; construite en ' + duree + ' ms');
ok(meca.pieces.every((p) => !p.dents || p.type === 'conique' || (p.dents >= 7 && p.dents <= 200)), 'de 7 à 200 dents partout (de ' + Math.min(...dentees.map((p) => p.dents)) + ' à ' + Math.max(...dentees.map((p) => p.dents)) + ')');
m.regler(new Date(2026, 11, 27, 3, 15, 0));
ok(m.etat.marche && !m.etat.bloque.length && !m.etat.arretes.length && !m.etat.libre.length && !m.etat.nonEngrenes.length, 'en marche, rien de bloqué, d’arrêté ni de libre');
ok(new Set(meca.pieces.map((p) => p.id)).size === meca.pieces.length && new Set(meca.arbres.map((a) => a.id)).size === meca.arbres.length, 'identifiants uniques');

console.log('\n2. Aucune roue n’en traverse une autre, ni un arbre');
const axe = (a) => a.axe || [0, 0, 1];
const centre = (p) => { const a = A.get(p.arbre); return a.axe ? [a.p[0], p.z, a.z] : [a.p[0], a.p[1], p.z]; };
const rayon = (p) => (p.type === 'came' ? Math.max(...p.forme.contour) : p.dents ? p.module * (p.dents / 2 + 1) : ['disque', 'tambour', 'cage'].includes(p.type) && !['volet', 'mois', 'lune', 'soleil', 'orbite'].includes(p.forme.genre) ? p.forme.r : 0);
const racine = (id) => (A.get(id).canon ? racine(A.get(id).canon) : id);
const maille = new Set(meca.liaisons.filter((l) => l.type === 'engrene').flatMap((l) => [l.a + '|' + l.b, l.b + '|' + l.a]));
const solides = meca.pieces.filter((p) => rayon(p) > 0 && p.id !== 'satellite'); // le satellite est DANS la cage
/* cylindres : disques des pièces et tiges des arbres */
const cyl = solides.map((p) => ({ id: p.id, ar: p.arbre, c: centre(p), n: axe(A.get(p.arbre)), R: rayon(p), e: p.ep }));
const tiges = meca.arbres.map((a) => { const n = axe(a), h = (a.z0 + a.z1) / 2; return { id: a.id, ar: a.id, c: a.axe ? [a.p[0], h, a.z] : [a.p[0], a.p[1], h], n, R: a.r, e: a.z1 - a.z0 }; });
function heurt(u, v) {
  const k = u.n.findIndex((x) => x), D = [v.c[0] - u.c[0], v.c[1] - u.c[1], v.c[2] - u.c[2]];
  if (v.n[k]) { if (Math.abs(D[k]) >= (u.e + v.e) / 2 - 1e-6) return false; return Math.hypot(D[0], D[1], D[2]) ** 2 - D[k] ** 2 < (u.R + v.R - 0.01) ** 2; }
  for (const [a, b] of [[u, v], [v, u]]) { const i = a.n.findIndex((x) => x), j = b.n.findIndex((x) => x); // axes croisés : on sonde le volume de l'un dans l'autre
    const e1 = [0, 0, 0], e2 = [0, 0, 0]; e1[(i + 1) % 3] = 1; e2[(i + 2) % 3] = 1;
    for (let q = 0; q <= 24; q++) for (let r = 0; r < 180; r++) for (const s of [-0.49, 0, 0.49]) { const rr = a.R * (1 - q / 40), t = r * TAU / 180, x = [0, 1, 2].map((d) => a.c[d] + e1[d] * rr * Math.cos(t) + e2[d] * rr * Math.sin(t) + a.n[d] * s * a.e);
      const dj = x[j] - b.c[j]; if (Math.abs(dj) < b.e / 2 && Math.hypot(x[0] - b.c[0], x[1] - b.c[1], x[2] - b.c[2]) ** 2 - dj ** 2 < b.R ** 2) return true; if (q > 8 && a.e > 4 * a.R) break; } }
  return false;
}
const boite = (u) => Math.max(u.R, u.e / 2);
const proches = (u, v) => Math.hypot(u.c[0] - v.c[0], u.c[1] - v.c[1], u.c[2] - v.c[2]) < Math.hypot(u.R, u.e / 2) + Math.hypot(v.R, v.e / 2);
const fautes = [];
for (let i = 0; i < cyl.length; i++) for (let j = i + 1; j < cyl.length; j++) { const u = cyl[i], v = cyl[j]; if (maille.has(u.id + '|' + v.id) || !proches(u, v)) continue;
  const memeAxe = racine(u.ar) === racine(v.ar); if (memeAxe) { const k = u.n.findIndex((x) => x); if (Math.abs(u.c[k] - v.c[k]) < (u.e + v.e) / 2 - 1e-6) fautes.push(u.id + ' / ' + v.id + ' (même axe)'); } else if (heurt(u, v)) fautes.push(u.id + ' / ' + v.id); }
ok(!fautes.length, cyl.length + ' disques deux à deux : ' + fautes.length + ' traversée(s) ' + fautes.slice(0, 6).join(', '));
const f2 = [];
for (const u of cyl) for (const v of tiges) if (racine(u.ar) !== racine(v.ar) && proches(u, v) && heurt(u, v)) f2.push(u.id + ' / arbre ' + v.id);
ok(!f2.length, cyl.length + ' disques contre ' + tiges.length + ' arbres : ' + f2.length + ' traversée(s) ' + f2.slice(0, 6).join(', '));

/* le bâti (immobile) ne doit couper la route d'aucune roue */
const segs = [];
for (const b of meca.bati) { const z0 = b.z - b.ep / 2, z1 = b.z + b.ep / 2;
  if (b.type === 'arc') for (let i = 1; i < b.chemin.length; i++) segs.push({ id: b.id, u: b.chemin[i - 1], v: b.chemin[i], r: b.l / 2, z0, z1 });
  else if (b.type === 'pont') for (const [i, j] of b.liens) segs.push({ id: b.id, u: b.points[i].p, v: b.points[j].p, r: Math.min(b.points[i].r, b.points[j].r), z0, z1 });
  else if (b.type === 'colonne') segs.push({ id: b.id, u: [b.p[0], b.y0], v: [b.p[0], b.y1], r: b.r, z0: b.p[1] - b.r, z1: b.p[1] + b.r });
  else if (b.type === 'socle') segs.push({ id: b.id, u: [b.boite[0], (b.boite[1] + b.boite[3]) / 2], v: [b.boite[2], (b.boite[1] + b.boite[3]) / 2], r: (b.boite[3] - b.boite[1]) / 2, z0: b.z0, z1: b.z1 });
  else if (b.type === 'poids') segs.push({ id: b.id, u: [b.p[0], -1180], v: [b.p[0], -560], r: b.r, z0: b.p[1] - b.r, z1: b.p[1] + b.r }); }
const f3 = [];
for (const d of cyl) { if (A.get(d.ar).axe) continue; for (const g of segs) { if (g.z0 >= d.c[2] + d.e / 2 || g.z1 <= d.c[2] - d.e / 2) continue; const dx = g.v[0] - g.u[0], dy = g.v[1] - g.u[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((d.c[0] - g.u[0]) * dx + (d.c[1] - g.u[1]) * dy) / l));
    if (Math.hypot(d.c[0] - g.u[0] - t * dx, d.c[1] - g.u[1] - t * dy) < d.R + g.r - 0.01) { f3.push(d.id + ' / ' + g.id); break; } } }
ok(!f3.length, cyl.length + ' disques contre le bâti (' + meca.bati.length + ' pièces fixes) : ' + f3.length + ' traversée(s) ' + f3.slice(0, 6).join(', '));
ok(meca.liaisons.filter((l) => l.type === 'poids').every((l) => l.y0 - l.course - 230 >= -1181), 'les deux poids restent au-dessus du socle sur toute leur course');

console.log('\n3. Entraxes et engrènements');
let pireE = 0, pireM = 0, n = 0, coni = 0;
for (const l of meca.liaisons) { if (l.type !== 'engrene') continue; const a = P.get(l.a), b = P.get(l.b), Aa = A.get(a.arbre), Ab = A.get(b.arbre); n++;
  pireM = Math.max(pireM, Math.abs(a.module - b.module));
  if (String(axe(Aa)) === String(axe(Ab))) { const u = centre(a), v = centre(b), k = axe(Aa).findIndex((x) => x), d = Math.sqrt(Math.max(0, Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]) ** 2 - (u[k] - v[k]) ** 2)); pireE = Math.max(pireE, Math.abs(d - a.module * (a.dents + b.dents) / 2), Math.abs(u[k] - v[k])); } else coni++; }
ok(pireE < 1e-6 && pireM < 1e-12, n + ' engrènements (dont ' + coni + ' conique) : écart d’entraxe et de plan max ' + pireE.toExponential(1) + ' mm, même module partout');
function phase() { let pire = 0; for (const l of meca.liaisons) { if (l.type !== 'engrene') continue; const a = P.get(l.a), b = P.get(l.b); if (String(axe(A.get(a.arbre))) !== String(axe(A.get(b.arbre)))) continue;
    const u = centre(a), v = centre(b), vert = !!A.get(a.arbre).axe, dx = v[0] - u[0], dh = vert ? -(v[2] - u[2]) : v[1] - u[1], beta = Math.atan2(-dx, dh);
    let e = ((beta - m.angle(a.id)) * a.dents / TAU + (beta + Math.PI - m.angle(b.id)) * b.dents / TAU - 0.5) % 1; if (e < 0) e += 1; pire = Math.max(pire, Math.min(e, 1 - e)); } return pire; }
let pp = 0; for (const d of [new Date(1900, 0, 1), new Date(1999, 11, 31, 23, 59, 59), new Date(2000, 1, 29, 12, 0, 0), new Date(2026, 11, 27, 3, 15, 0), new Date(2100, 11, 31, 18, 7, 11)]) { m.regler(d); pp = Math.max(pp, phase()); for (let i = 0; i < 400; i++) { m.pas(0.0173); pp = Math.max(pp, phase()); } }
ok(pp < 1e-4, 'une dent tombe toujours dans un creux (5 dates, 2000 instants) : décalage max ' + pp.toExponential(1) + ' pas');

console.log('\n4. Lectures contre des calculs indépendants (40 dates, 1900-2100, lues sur les seuls angles)');
const jd = (d) => d / 86400000 + 2440587.5;
const frac = (x) => x - Math.floor(x), ecart = (a, b, m2) => Math.abs(((a - b) % m2 + 1.5 * m2) % m2 - m2 / 2);
function soleilNOAA(J) { const T = (J - 2451545) / 36525, L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, Ms = 357.52911 + T * (35999.05029 - 0.0001537 * T), e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(Ms * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Ms * RAD) * (0.019993 - 0.000101 * T) + Math.sin(3 * Ms * RAD) * 0.000289, om = 125.04 - 1934.136 * T, lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * RAD);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om * RAD), y = Math.tan(eps * RAD / 2) ** 2;
  const E = 4 / RAD * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(Ms * RAD) + 4 * e * y * Math.sin(Ms * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * Ms * RAD));
  const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(lam * RAD)), f = 45 * RAD, H = Math.acos((Math.cos(90.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec))) / RAD / 15;
  return { E, H, lam: ((lam % 360) + 360) % 360 }; }
function luneMeeus(J) { const T = (J - 2451545) / 36525, Lp = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, Mp = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T, s = (x) => Math.sin(x * RAD);
  const lon = Lp + 6.288774 * s(Mp) + 1.274027 * s(2 * D - Mp) + 0.658314 * s(2 * D) + 0.213618 * s(2 * Mp) - 0.185116 * s(M) - 0.114332 * s(2 * F);
  const sol = soleilNOAA(J).lam, ph = ((lon - sol) % 360 + 360) % 360; return { lon: ((lon % 360) + 360) % 360, age: ph / 360 * 29.530589 }; }
/* éléments képlériens JPL (1800-2050) : longitude héliocentrique vraie */
const EL = [[0.20563593, 0.00001906, 252.25032350, 149472.67411175, 77.45779628, 0.16047689], [0.00677672, -0.00004107, 181.97909950, 58517.81538729, 131.60246718, 0.00268329], [0.01671123, -0.00004392, 100.46457166, 35999.37244981, 102.93768193, 0.32327364],
  [0.09339410, 0.00007882, -4.55343205, 19140.30268499, -23.94362959, 0.44441088], [0.04838624, -0.00013253, 34.39644051, 3034.74612775, 14.72847983, 0.21252668], [0.05386179, -0.00050991, 49.95424423, 1222.49362201, 92.59887831, -0.41897216]];
function kepler(k, J) { const T = (J - 2451545) / 36525, [e0, ed, L0, Ld, w0, wd] = EL[k], e = e0 + ed * T, L = L0 + Ld * T, w = w0 + wd * T; const M = (L - w) * RAD; let E = M; for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)); return (((v / RAD + w) % 360) + 360) % 360; }
const dates = [new Date(1900, 0, 1, 6, 30, 15), new Date(1900, 1, 28, 23, 59, 30), new Date(1904, 1, 29, 12, 0, 0), new Date(2000, 1, 29, 12, 34, 56), new Date(2096, 1, 29, 1, 2, 3), new Date(2100, 1, 28, 23, 0, 0), new Date(2100, 2, 1, 0, 0, 30), new Date(2100, 11, 31, 23, 59, 59), new Date(2024, 1, 29, 8, 0, 0)];
for (let i = dates.length; i < 40; i++) { const d = new Date(1900, 0, 1); d.setDate(d.getDate() + Math.floor(frac(i * 0.6180339887) * 73000)); d.setHours((i * 7) % 24, (i * 13) % 60, (i * 29) % 60); dates.push(d); }
const pire = {}; const noter = (k, v, ou) => { if (!pire[k] || v > pire[k].v) pire[k] = { v, ou }; };
let faux = [];
for (const d of dates) {
  m.regler(d); m.pas(0); const r = RO.horloge.lire(m);
  const U = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()), J = jd(U), quand = d.toISOString().slice(0, 10);
  const s = soleilNOAA(J), l = luneMeeus(J);
  noter('heure (s)', ecart(r.heures, (d.getHours() % 12) + d.getMinutes() / 60 + d.getSeconds() / 3600, 12) * 3600, quand);
  noter('minute (s)', ecart(r.minutes, d.getMinutes() + d.getSeconds() / 60, 60) * 60, quand);
  noter('seconde (s)', ecart(r.secondes, d.getSeconds(), 60), quand);
  const jour = (d.getDay() + 6) % 7; if (r.jour !== jour || r.quantieme !== d.getDate() || r.mois !== d.getMonth() + 1 || r.anneeDuSiecle !== ((d.getFullYear() % 100) + 100) % 100) faux.push(quand + ' lu ' + [r.jour, r.quantieme, r.mois, r.anneeDuSiecle]);
  noter('équation du temps, aiguille du temps vrai (min)', Math.abs(r.equation - s.E), quand);
  noter('équation du temps, petit cadran (min)', Math.abs(r.equationCadran - s.E), quand);
  noter('lever du soleil, 45e parallèle (min)', Math.abs(r.lever - (12 - s.H)) * 60, quand);
  noter('coucher du soleil (min)', Math.abs(r.coucher - (12 + s.H)) * 60, quand);
  noter('âge de la lune (jours)', ecart(r.ageLune, l.age, 29.530589), quand);
  noter('soleil au zodiaque (°)', ecart(r.soleilZodiaque, s.lam, 360), quand);
  noter('lune au zodiaque (°)', ecart(r.luneZodiaque, l.lon, 360), quand);
  const Tj = (J - 2451545) / 36525;
  noter('nœuds de la lune (°)', ecart(r.noeuds, 125.04452 - 1934.136261 * Tj, 360), quand);
  noter('apogée de la lune (°)', ecart(r.apogee, 263.3532465 + 4069.0137287 * Tj, 360), quand);
  ['Mercure', 'Vénus', 'Terre', 'Mars', 'Jupiter', 'Saturne'].forEach((nom, k) => noter(nom + ' (°, moyen contre vrai)', ecart(r.planetes[k], kepler(k, J), 360), quand));
}
ok(!faux.length, 'jour, quantième, mois, année du siècle : ' + faux.length + ' faute(s) sur ' + dates.length + ' dates ' + faux.slice(0, 5).join(' ; '));
const limites = { 'heure (s)': 2, 'minute (s)': 2, 'seconde (s)': 1, 'équation du temps, aiguille du temps vrai (min)': 2, 'équation du temps, petit cadran (min)': 2, 'lever du soleil, 45e parallèle (min)': 5, 'coucher du soleil (min)': 5, 'âge de la lune (jours)': 1.2, 'soleil au zodiaque (°)': 3.5, 'lune au zodiaque (°)': 9, 'nœuds de la lune (°)': 1.5, 'apogée de la lune (°)': 3, 'Mercure (°, moyen contre vrai)': 26, 'Vénus (°, moyen contre vrai)': 2, 'Terre (°, moyen contre vrai)': 3.5, 'Mars (°, moyen contre vrai)': 13, 'Jupiter (°, moyen contre vrai)': 7, 'Saturne (°, moyen contre vrai)': 9 };
for (const k of Object.keys(limites)) ok(pire[k].v <= limites[k], k + ' : écart max ' + pire[k].v.toFixed(2) + ' (le ' + pire[k].ou + ', limite ' + limites[k] + ')');

console.log('\n4 bis. Aujourd’hui, dimanche 27 décembre 2026, recalculé à la main');
{ const [an, mo, jo, h, mn, sec] = [2026, 12, 27, 15, 20, 40]; m.regler(new Date(an, mo - 1, jo, h, mn, sec)); m.pas(0); const r = RO.horloge.lire(m);
  /* congruence de Zeller (0 = lundi), sans Date */
  const Mz = mo < 3 ? mo + 12 : mo, A_ = mo < 3 ? an - 1 : an, zeller = (jo + Math.floor(13 * (Mz + 1) / 5) + A_ % 100 + Math.floor((A_ % 100) / 4) + Math.floor(Math.floor(A_ / 100) / 4) + 5 * Math.floor(A_ / 100) + 5) % 7;
  const J = jd(Date.UTC(an, mo - 1, jo, h, mn, sec)), moyenne = ((J - 2451550.09766) % 29.530588853 + 29.530588853) % 29.530588853, vraie = luneMeeus(J).age, so = soleilNOAA(J);
  const hm = (x) => Math.floor(x) + ' h ' + String(Math.round((x % 1) * 60)).padStart(2, '0');
  ok(Math.abs(r.heures - (3 + 20 / 60 + 40 / 3600)) < 1e-3 && Math.abs(r.minutes - (20 + 40 / 60)) < 0.02 && Math.abs(r.secondes - 40) < 1, 'heure lue ' + r.heures.toFixed(3) + ' h, ' + r.minutes.toFixed(2) + ' min, ' + r.secondes.toFixed(0) + ' s pour 15 h 20 min 40 s');
  ok(r.quantieme === 27 && r.mois === 12 && r.jour === zeller && zeller === 6 && r.anneeDuSiecle === 26, 'date lue : jour ' + r.jour + ' (Zeller ' + zeller + ', dimanche), ' + r.quantieme + '/' + r.mois + '/' + r.anneeDuSiecle);
  ok(ecart(r.ageLune, vraie, 29.530589) < 1 && ecart(r.ageLune, moyenne, 29.530589) < 1, 'lune : âge lu ' + r.ageLune.toFixed(2) + ' j ; lunaison moyenne ' + moyenne.toFixed(2) + ' j ; Meeus ' + vraie.toFixed(2) + ' j');
  ok(Math.abs(r.lever - (12 - so.H)) * 60 < 3 && Math.abs(r.coucher - (12 + so.H)) * 60 < 3, 'soleil au 45e parallèle (heure solaire) : lever lu ' + hm(r.lever) + ' (calcul ' + hm(12 - so.H) + '), coucher lu ' + hm(r.coucher) + ' (calcul ' + hm(12 + so.H) + ')'); }

console.log('\n4 ter. Fins de février et d’année passées en accéléré');
{ const comme = () => { const d = new Date(Math.round(m.temps() * 1000)), r = RO.horloge.lire(m); return r.quantieme === d.getUTCDate() && r.mois === d.getUTCMonth() + 1 && r.jour === (d.getUTCDay() + 6) % 7 && r.anneeDuSiecle === d.getUTCFullYear() % 100; };
  const lu = () => { const r = RO.horloge.lire(m); return r.quantieme + '/' + r.mois + '/' + r.anneeDuSiecle; };
  for (const [nom, debut, attendus] of [['28 février 2027', [2027, 1, 27], ['27/2/27', '28/2/27', '1/3/27']], ['29 février 2028', [2028, 1, 28], ['28/2/28', '29/2/28', '1/3/28']], ['31 décembre 2027', [2027, 11, 30], ['30/12/27', '31/12/27', '1/1/28']]]) {
    m.vitesse = 1; m.regler(new Date(debut[0], debut[1], debut[2], 12, 0, 0)); m.vitesse = 21600; const vus = [lu()]; let fautes = 0;
    for (let i = 0; i < 60 * 8; i++) { m.pas(1 / 60); const hj = ((m.temps() % 86400) + 86400) % 86400; if (hj <= 10800) continue; if (!comme()) fautes++; const x = lu(); if (x !== vus[vus.length - 1]) vus.push(x); } // relevé après 3 h : à minuit, l'aiguille du quantième balaie les jours sautés
    ok(!fautes && attendus.every((x) => vus.includes(x)), nom + ' à 6 h par seconde : ' + vus.slice(0, 3).join(' > ') + (fautes ? ' ; ' + fautes + ' image(s) fausse(s)' : '')); }
  for (const [nom, v, s_] of [['un mois par seconde', 2592000, 20], ['un an par seconde', 31557600, 8]]) { m.vitesse = 1; m.regler(new Date(2027, 0, 15, 12)); m.vitesse = v; for (let i = 0; i < 60 * s_; i++) m.pas(1 / 60); m.vitesse = 1; for (let i = 0; i < 240; i++) m.pas(1 / 60);
    ok(comme(), nom + ' pendant ' + s_ + ' s puis retour au temps réel : ' + lu() + ', juste'); } }

console.log('\n5. Le calendrier rejoué jour par jour, de 1896 à 2104 (1900, 2000 et 2100 compris)');
m.regler(new Date(1896, 0, 1, 12, 0, 0)); let nj = 0, fc = [];
for (let t = Date.UTC(1896, 0, 1, 12); t < Date.UTC(2104, 11, 31); t += 86400000) { const d = new Date(t), r = RO.horloge.lire(m), c = m.calendrier();
  if (r.quantieme !== d.getUTCDate() || r.mois !== d.getUTCMonth() + 1 || r.jour !== (d.getUTCDay() + 6) % 7 || r.anneeDuSiecle !== ((d.getUTCFullYear() % 100) + 100) % 100 || c.annee !== d.getUTCFullYear()) { if (fc.length < 5) fc.push(d.toISOString().slice(0, 10) + ' lu ' + [r.quantieme, r.mois, r.jour, r.anneeDuSiecle]); }
  nj++; m.jours(1); }
ok(!fc.length, nj + ' jours enchaînés par les seuls sauts : ' + (fc.length ? fc.join(' ; ') : 'aucune faute'));
m.regler(new Date(2100, 1, 28, 23, 59, 50)); for (let i = 0; i < 1200; i++) m.pas(1 / 60); let r = RO.horloge.lire(m);
ok(r.quantieme === 1 && r.mois === 3, 'minuit du 28 février 2100 en temps réel : saut au ' + r.quantieme + '/' + r.mois);
m.regler(new Date(2000, 1, 28, 23, 59, 50)); for (let i = 0; i < 1200; i++) m.pas(1 / 60); r = RO.horloge.lire(m);
ok(r.quantieme === 29 && r.mois === 2, 'minuit du 28 février 2000 : ' + r.quantieme + '/' + r.mois);
m.regler(new Date(2026, 11, 31, 23, 0, 0)); m.vitesse = 3600; for (let i = 0; i < 120; i++) m.pas(1 / 60); m.vitesse = 1; for (let i = 0; i < 90; i++) m.pas(1 / 60); r = RO.horloge.lire(m);
ok(r.quantieme === 1 && r.mois === 1 && r.anneeDuSiecle === 27, 'à 3600 fois, du 31 décembre 2026 au ' + r.quantieme + '/' + r.mois + '/' + r.anneeDuSiecle);

console.log('\n6. Marche, sonnerie, précession');
m.regler(new Date(2026, 5, 1, 11, 59, 55)); let coups = []; m.surEvenement = (nom, a) => { if (nom === 'coup') coups.push(a); }; for (let i = 0; i < 60 * 30; i++) m.pas(1 / 60); m.surEvenement = null;
ok(coups.filter((c) => c === 'quart').length === 4 && coups.filter((c) => c === 'heure').length === 12, 'à midi : ' + coups.filter((c) => c === 'quart').length + ' coups de quarts puis ' + coups.filter((c) => c === 'heure').length + ' coups d’heure');
m.regler(new Date(2026, 5, 1, 3, 14, 55)); coups = []; m.surEvenement = (nom, a) => { if (nom === 'coup') coups.push(a); }; for (let i = 0; i < 60 * 15; i++) m.pas(1 / 60); m.surEvenement = null;
ok(coups.length === 1 && coups[0] === 'quart', 'à 3 h 15 : ' + coups.length + ' coup (quart)');
m.regler(new Date(2026, 5, 1, 10, 0, 0)); let recule = 0, prec = m.tours('echap'), somme = 0; for (let i = 0; i < 600; i++) { m.pas(1 / 120); const x = m.tours('echap'); let d = x - prec; if (d > 1) d -= 2; if (d < -1) d += 2; if (d > 1e-7) recule++; somme += d; prec = x; }
ok(recule > 100 && Math.abs(-somme * 60 - 5) < 0.8, 'échappement : la roue recule un peu entre deux chutes (' + recule + ' instants sur 600) et avance de ' + (-somme * 60).toFixed(2) + ' s en 5 s');
/* les limaçons : chaque heure présente une marche plus profonde au râteau */
const marches = []; for (let h = 1; h <= 12; h++) { m.regler(new Date(2026, 5, 1, h % 12, 30, 0)); marches.push(m.tours('bras-heures')); }
ok(marches.every((v, i) => !i || v < marches[i - 1] - 1e-4), 'limaçon des heures : douze positions du râteau, une par heure');
const q4 = []; for (const mn of [7, 22, 37, 52]) { m.regler(new Date(2026, 5, 1, 5, mn, 0)); q4.push(m.tours('bras-quarts')); }
ok(q4.every((v, i) => !i || v < q4[i - 1] - 1e-4), 'limaçon des quarts : quatre positions du râteau');
for (const [id, ans_, nom] of [['nombre-or', 19, 'nombre d’or'], ['cycle-solaire', 28, 'cycle solaire'], ['cycle-indiction', 15, 'indiction'], ['noeuds-fond', 18.6134, 'nœuds'], ['metonique', 19, 'cycle de Méton'], ['saros', 18.03001, 'saros des éclipses'], ['octaeteride', 8, 'octaétéride'], ['jubile', 25, 'jubilé']]) {
  const q = m.rapport(id), t = q && Math.abs(q[1] / q[0]) * (q[2] === 'saut' ? 1 / 12 : meca.battement / 86400 / 365.242190) * (q[2] === 'saut' ? 1 : 1);
  const an_ = q && q[2] === 'saut' ? Math.abs(q[1] / q[0]) / 12 : t; ok(q && Math.abs(an_ - ans_) / ans_ < 1e-4, 'comput, au fond : ' + nom + ', un tour en ' + (an_ || 0).toFixed(4) + ' ans'); }
for (const [id, h, nom] of [['maree', 24.8412, 'jour lunaire (marées)']]) { const q = m.rapport(id), t = q && Math.abs(q[1] / q[0]) * meca.battement / 3600; ok(q && Math.abs(t - h) / h < 2e-5, nom + ' : un tour en ' + (t || 0).toFixed(5) + ' h'); }
/* les limaçons en vue (en bas à gauche) tournent à l'heure, comme ceux du centre */
for (const [a, b, nom] of [['limacon-quarts-vu', 'centre', 'des quarts'], ['limacon-heures-vu', 'heures', 'des heures']]) { const u = m.rapport(a), v = m.rapport(b); ok(u && v && u[0] === v[0] && u[1] === v[1], 'limaçon ' + nom + ' en vue : même vitesse et même sens que « ' + b + ' » (' + (u && u.join('/')) + ' contre ' + (v && v.join('/')) + ')'); }
const rp = m.rapport('precession'); const ans = Math.abs(rp[1] / rp[0]) * meca.battement / 86400 / 365.25636; // en années sidérales (celles de l’arbre de la Terre)
ok(Math.abs(ans - 25772) < 2, 'précession : un tour en ' + ans.toFixed(3) + ' ans (' + rp[0] + '/' + rp[1] + ' tour par battement)');
let dv = 0; m.regler(new Date(2026, 1, 11, 0, 0, 0)); let av = null; for (let i = 0; i < 2880; i++) { m.regler(Date.UTC(2026, 1, 11) / 1000 + i * 30); m.pas(0); const x = RO.horloge.lire(m).equation; if (av !== null) dv = Math.max(dv, Math.abs(x - av)); av = x; }
ok(dv < 0.05, 'aiguille du temps vrai continue sur 24 h (saut max ' + dv.toFixed(3) + ' min)');

console.log('\n7. Huit modifications, et leur conséquence');
const d0 = new Date(2026, 11, 27, 10, 8, 0);
const neuf = () => { const x = RO.moteur.creer(meca); x.regler(d0); return x; };
const roule = (x, s) => { for (let i = 0; i < s * 60; i++) x.pas(1 / 60); };
const tour = (x, id) => x.angle(id) / TAU;
let x, a0, b0;
x = neuf(); x.modifier({ retirer: 'marche-r1' }); a0 = tour(x, 'aig-secondes'); roule(x, 3);
ok(Math.abs(tour(x, 'aig-secondes') - a0) < 1e-9 && Math.abs(x.vitesseDe('aig-minutes')) > 1e-3, '1. roue retirée près de l’échappement : la trotteuse s’arrête, l’amont dévale (aiguille des minutes à ' + (Math.abs(x.vitesseDe('aig-minutes')) / TAU * 60).toFixed(1) + ' tours/min), le poids descend');
x = neuf(); x.modifier({ retirer: 'minuterie-r2' }); a0 = tour(x, 'aig-heures'); b0 = tour(x, 'aig-secondes'); roule(x, 10);
ok(Math.abs(tour(x, 'aig-heures') - a0) < 1e-9 && tour(x, 'aig-secondes') !== b0 && x.etat.marche, '2. roue des heures retirée : les heures s’arrêtent, le reste marche');
x = neuf(); x.modifier({ remplacer: { id: 'minuterie-r2', dents: 64 } }); a0 = x.vitesseDe('aig-heures'); b0 = x.vitesseDe('aig-minutes');
ok(Math.abs(b0 / a0 - 24) < 1e-9 && !x.etat.bloque.length, '3. roue des heures à 64 dents au lieu de 32 : l’aiguille des heures va ' + (b0 / a0).toFixed(1) + ' fois moins vite que les minutes (au lieu de 12)');
x = neuf(); x.modifier({ remplacer: { id: 'marche-r1', dents: 9, ajuste: false } });
ok(x.etat.bloque.length > 0 && x.etat.casse || x.etat.nonEngrenes.length > 0, '4. pignon de 9 à la place de 8, au même pas : ' + (x.etat.bloque.length ? 'ça coince (' + x.etat.bloque.join(', ') + ')' : 'ne s’engrène plus'));
x = neuf(); const L = P.get('balancier').forme.L; a0 = Math.abs(x.vitesseDe('aig-minutes')); x.modifier({ remplacer: { id: 'balancier', L: L * 1.21 } });
ok(Math.abs(a0 / Math.abs(x.vitesseDe('aig-minutes')) - 1.1) < 1e-9, '5. balancier allongé de 21 % : l’horloge retarde du facteur ' + (a0 / Math.abs(x.vitesseDe('aig-minutes'))).toFixed(3) + ' (racine de la longueur)');
x = neuf(); x.modifier({ retirer: 'ancre' }); roule(x, 2);
ok(x.etat.libre.includes('echap') && Math.abs(x.vitesseDe('aig-secondes')) / TAU > 1, '6. ancre retirée : tout le rouage dévale (trotteuse à ' + (Math.abs(x.vitesseDe('aig-secondes')) / TAU).toFixed(0) + ' tours/s), puis le poids touche le socle');
x = neuf(); x.modifier({ ajouter: { arbres: [{ id: 'intrus', p: [0, 0], z0: 0, z1: 1, r: 3 }], pieces: [], liaisons: [] } });
const mu = P.get('minuterie-r1'), pa = A.get(mu.arbre).p; x = neuf();
x.modifier({ ajouter: { pieces: [{ id: 'intrus', arbre: 'heures', type: 'roue', dents: 30, module: 3.5, z: mu.z, ep: 8, matiere: 'laiton' }], liaisons: [{ type: 'engrene', a: 'minuterie-r1', b: 'intrus' }] } });
ok(x.etat.bloque.length > 0, '7. une roue de trop qui ferme une boucle aux rapports contraires : bloqué, en cause ' + x.etat.bloque.slice(0, 6).join(', ') + (x.etat.bloque.length > 6 ? '…' : ''));
x = neuf(); x.modifier({ retirer: 'volant' }); x.sonner(0); roule(x, 1.5); const vite = x.sonnerie().fait; const y = neuf(); y.sonner(0); roule(y, 1.5);
ok(vite > y.sonnerie().fait * 2, '8. volant de sonnerie retiré : ' + vite + ' coups en 1,5 s au lieu de ' + y.sonnerie().fait);
x = neuf(); x.modifier({ retirer: 'marche-r1' }); x.modifier({ tout: true }); x.regler(d0); r = RO.horloge.lire(x);
ok(x.etat.marche && Math.abs(r.minutes - 8) < 0.05, '« tout remettre » : l’horloge repart à l’heure');

/* continuité : retirer, remettre, remplacer ne fait sauter aucune aiguille, et les dents restent dans les creux */
x = neuf(); roule(x, 2); const etat = () => meca.arbres.filter((a) => !['echap', 'ancre'].includes(a.id)).map((a) => x.tours(a.id)); let saut = 0;
for (const mo of [{ retirer: 'marche-r1' }, { remettre: 'marche-r1' }, { retirer: 'force-r3' }, { remettre: 'force-r3' }, { remplacer: { id: 'minuterie-r2', dents: 40 } }]) { const u = etat(); x.modifier(mo); const v = etat(); u.forEach((t, i) => { let d = Math.abs(v[i] - t) % 1; saut = Math.max(saut, Math.min(d, 1 - d)); }); roule(x, 2); }
ok(saut < 2e-3, 'retirer, remettre, remplacer : aucune aiguille ne saute (écart max ' + (saut * 360).toFixed(2) + '°)');
x = neuf(); x.modifier({ retirer: 'marche-r1' }); a0 = x.poids()[0].y; roule(x, 5); ok(x.poids()[0].y < a0 - 20, 'roue retirée : le poids dévale de ' + (a0 - x.poids()[0].y).toFixed(0) + ' mm en 5 s');
x.modifier({ remettre: 'marche-r1' }); a0 = x.tours('echap'); roule(x, 3); ok(x.etat.marche && Math.abs(x.tours('echap') - a0) > 0.02, 'roue remise : l’échappement repart');
x = neuf(); x.regler(new Date(2027, 0, 1, 0, 30, 0)); x.vitesse = -3600; roule(x, 1); x.vitesse = 1; roule(x, 1); r = RO.horloge.lire(x);
ok(r.quantieme === 31 && r.mois === 12 && r.anneeDuSiecle === 26, 'le temps à rebours : du 1er janvier 2027 au ' + r.quantieme + '/' + r.mois + '/' + r.anneeDuSiecle);

console.log('\n7 bis. Ce qui remue à vue, et le carillon');
{ m.modifier({ tout: true }); m.regler(new Date(2026, 11, 27, 10, 9, 30));
  /* dix secondes de temps réel : ce qui a tourné d'assez pour se voir (plus de 8 mm au bord) */
  const suivis = [['balancier', 'balancier', 600], ['trotteuse', 'aig-secondes', 72], ['roue d’échappement', 'roue-echap', 80], ['ailettes du bas', 'volant-ailettes', 74], ['ailettes du sommet, à gauche', 'volant-g', 62], ['ailettes du sommet, à droite', 'volant-d', 62], ['remontoir : le poids', 'masse-remontoir', 165], ['remontoir : le limaçon', 'limacon-remontoir', 70], ['sommet, grande roue gauche', 'report-g-r1', 81], ['sommet, grande roue droite', 'report-d-r1', 81]];
  const min = new Map(), max = new Map(), course = new Map(), avant = new Map(suivis.map(([, id]) => [id, m.angle(id)]));
  for (let i = 0; i < 600; i++) { m.pas(1 / 60); for (const [, id] of suivis) { const a = m.angle(id); let d = a - avant.get(id); d = Math.atan2(Math.sin(d), Math.cos(d)); course.set(id, (course.get(id) || 0) + Math.abs(d)); avant.set(id, a); } }
  const vifs = suivis.filter(([, id, R]) => course.get(id) * R > 8);
  ok(vifs.length >= 8, vifs.length + ' mouvements de face en 10 s : ' + vifs.map(([n, id, R]) => n + ' (' + Math.round(course.get(id) * R) + ' mm)').join(', '));
  /* les six marteaux : toute la levée, ni entre eux, ni dans les colonnes */
  const PM = new Map(meca.pieces.map((p) => [p.id, p])), seg = (id, a) => { const p = PM.get(id), ar = meca.arbres.find((x) => x.id === p.arbre).p, L = p.forme.longueur, th = p.phase + a, c = [ar[0] - L * Math.sin(th), ar[1] + L * Math.cos(th)], w = 1.25 * p.forme.r;
    return { p, c, z: p.z, R: 0.6 * p.forme.r, tete: [[c[0] - w * Math.cos(th), c[1] - w * Math.sin(th)], [c[0] + w * Math.cos(th), c[1] + w * Math.sin(th)]], manche: [ar, c] }; };
  const pt = (q, u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], t = Math.max(0, Math.min(1, ((q[0] - u[0]) * dx + (q[1] - u[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(q[0] - u[0] - t * dx, q[1] - u[1] - t * dy); };
  const loin = (s1, s2) => { let d = 1e9; for (let i = 0; i <= 20; i++) d = Math.min(d, pt([s1[0][0] + (s1[1][0] - s1[0][0]) * i / 20, s1[0][1] + (s1[1][1] - s1[0][1]) * i / 20], s2[0], s2[1])); return d; };
  let fautes = [];
  for (const n of ['heures', 'quarts']) { const ids = ['marteau-' + n, 'marteau-' + n + '-2', 'marteau-' + n + '-3'];
    for (const id of ids) for (let k = 0; k <= 10; k++) { const a = seg(id, 0.42 * PM.get(id).forme.sens * k / 10); // un seul marteau levé à la fois
      for (const o of ids) { if (o === id) continue; const b = seg(o, 0); if (Math.abs(a.z - b.z) >= a.R + b.R) continue; if (loin(a.tete, b.tete) < a.R + b.R || loin(b.manche, a.tete) < a.R + 4 || loin(a.manche, b.tete) < b.R + 4) fautes.push(id + ' / ' + o); }
      for (const q of a.tete) if ((Math.abs(q[0]) - 1140) ** 2 + (a.z - 76) ** 2 < 44 ** 2) fautes.push(id + ' / colonne'); } }
  ok(!fautes.length, 'six marteaux, de rayons ' + [1, 2, 3].map((k) => PM.get('marteau-quarts' + (k > 1 ? '-' + k : '')).forme.r).join(', ') + ' : ' + fautes.length + ' heurt(s) sur toute la levée ' + [...new Set(fautes)].slice(0, 4).join(', ')); }

console.log('\n8. Coût');
m.regler(d0); m.pas(1 / 60); const t1 = process.hrtime.bigint(); for (let i = 0; i < 100000; i++) m.pas(1 / 60); const us = Number(process.hrtime.bigint() - t1) / 1e8;
ok(us < 100, 'un pas : ' + us.toFixed(2) + ' µs ; chaîne de la force jusqu’à Saturne : ' + m.chaine('astre-saturne').length + ' pièces');
if (global.gc) { global.gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 100000; i++) m.pas(1 / 60); global.gc(); console.log('        mémoire après 100 000 pas : ' + ((process.memoryUsage().heapUsed - h0) / 1024).toFixed(0) + ' Ko'); }
console.log('\n' + (echecs ? echecs + ' ÉCHEC(S)' : 'Tout passe.'));
process.exitCode = echecs ? 1 : 0;

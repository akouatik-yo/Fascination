// Le noyau sans écran : la descente sans fin est continue (aucun saut au rebouclage), les pas en arrière reviennent, l'état se propage. node essais.mjs
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
const PO = createRequire(import.meta.url)('./po-noyau.js');
const pl = new URL('images/plan.json', import.meta.url); if (existsSync(pl)) PO.regler(JSON.parse(readFileSync(pl, 'utf8')));
let bon = 0, mal = 0; const ok = (v, quoi) => { if (v) bon++; else { mal++; if (mal < 12) console.log('RATÉ', quoi); } };
/* écart entre deux images successives, la seconde ramenée à la profondeur de la première */
function ecart(a, pa, b, pb) { let f = b; for (let i = pa; i < pb; i++) f = PO.descendre(f); for (let i = pb; i < pa; i++) f = PO.remonter(f); return Math.max(Math.abs(Math.log(f.w / a.w)), Math.abs(f.cx - a.cx) / a.w, Math.abs(f.cy - a.cy) / a.w, Math.abs(f.z - a.z) / a.w); }
let graine = 7; const h = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
for (const asp of [1333 / 657, 844 / 390, 16 / 9]) {
  /* la plongée seule, trente secondes : des niveaux, et jamais un saut */
  const V = new PO.Visite(asp); V.plonger(true); let pire = 0, dmax = 0, avant;
  for (let i = 0; i < 900; i++) { const a = { ...V.f }, pa = V.prof; V.pas(1 / 30); const e = ecart(a, pa, V.f, V.prof); pire = Math.max(pire, e); if (i > 60) { const d = e; if (avant) dmax = Math.max(dmax, Math.abs(d - avant)); avant = d; } }
  ok(V.prof >= 5, 'profondeur ' + V.prof); ok(pire < .06, 'saut de plongée ' + pire); ok(dmax < .002, 'vitesse irrégulière au rebouclage ' + dmax);
  /* remonter jusqu'en haut */
  V.plonger(false); for (let i = 0; i < 90; i++) V.pas(1 / 30);
  let n = 0; while (n++ < 60) { const a = { ...V.f }, pa = V.prof; if (!V.reculer()) break; ok(ecart(a, pa, V.f, V.prof) < 1e-9, 'saut au recul'); for (let i = 0; i < 120; i++) V.pas(1 / 30); }
  ok(V.prof === 0 && V.ou === 'salle' && n < 60, 'retour en haut ' + V.prof + ' ' + V.ou);
  /* des milliers de gestes au hasard */
  const lieux = ['salle', 'facade', ...PO.CASES.map((c) => c.id)]; const W = new PO.Visite(asp); let p = 0;
  for (let i = 0; i < 40000; i++) { const q = h(); if (q < .008) W.aller(lieux[Math.floor(h() * lieux.length)]); else if (q < .012) W.plonger(true); else if (q < .022) W.plonger(false); else if (q < .025) W.reculer();
    const a = { ...W.f }, pa = W.prof; W.pas(1 / 30); const e = ecart(a, pa, W.f, W.prof); p = Math.max(p, e); ok(Number.isFinite(W.f.w) && W.f.w > .03 && W.f.w < 5.01 && e < .45, `gestes : w ${W.f.w} saut ${e} ${W.ou}`); }
  console.log(`écran ${asp.toFixed(2)} : plongée ${V.profMax} niveaux, écart max par image ${pire.toFixed(3)} ; au hasard ${p.toFixed(3)}, profondeur ${W.profMax}`);
}
/* l'état : un souffle en petit arrive ici, avec un léger retard plus bas ; aller et retour */
const E = new PO.Etat(), recu = []; E.ecoutes.push((...a) => recu.push(a)); for (let i = 0; i < 90; i++) E.pas(1 / 30);
E.effet('bougie', { i: 0 }, 2); E.pas(1 / 30); ok(E.lire('b0', 2) === 0, 'niveau du geste'); ok(E.lire('b0', 0) === 1, 'retard'); for (let i = 0; i < 20; i++) E.pas(1 / 30); ok(E.lire('b0', 0) === 0, 'la grande s’éteint'); ok(recu[0][0] === 'bougie' && recu[0][1].on === false, 'hôte prévenu');
E.effet('bougie', { i: 0, on: true }, 0, true); ok(recu.length === 1 && E.v.b0 === 1, 'depuis l’hôte : pas d’écho');
E.effet('train', 1); ok(!E.effet('train', 1), 'un seul train'); for (let i = 0; i < 240; i++) E.pas(1 / 30); ok(E.effet('train', 1), 'il repart');
const R = new PO.Retard(.5); let x; for (let i = 0; i < 60; i++) x = R.pas(1 / 30, i < 30 ? 0 : 1, 0, 0); ok(x[0] === 1, 'suit'); for (let i = 0; i < 10; i++) x = R.pas(1 / 30, -1, 0, 0); ok(x[0] === 1, 'avec retard');
ok(PO.variante(0) === '' && PO.variante(2) === '' && PO.variante(3) !== '', 'rien avant trois niveaux');
console.log(`${bon} bons, ${mal} ratés`); process.exit(mal ? 1 : 0);

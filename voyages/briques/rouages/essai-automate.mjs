/* Essais de l'automate qui dessine, sans écran : node essai-automate.mjs [sortie.json des tracés] */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
require('./ro-formes.js'); require('./ro-pieces.js');
const RO = require('./ro-automate.js');
const A = RO.automate, G = A.GEO, E = A.etat, L = G.feuille.l;
let rates = 0; const verif = (ok, quoi) => { if (!ok) { rates++; console.log('  RATÉ  ' + quoi); } };

/* trois dessins de plus : une spirale, une écriture, un gribouillis */
const g = RO.graine ? RO.graine(5) : (() => { let k = 5; return () => ((k = (k * 48271) % 2147483647) / 2147483647); })();
const spirale = () => { const t = []; for (let i = 0; i <= 900; i++) { const a = i / 900 * 7 * Math.PI * 2, r = 4 + 74 * i / 900; t.push([r * Math.cos(a), r * Math.sin(a)]); } return [t]; };
const ecriture = () => { const t = []; for (let i = 0; i <= 700; i++) { const x = i / 700, a = x * 14 * Math.PI; t.push([-105 + 210 * x + 9 * Math.cos(a), 22 * Math.sin(a) + 12 * Math.sin(x * 5)]); } const u = []; for (let i = 0; i <= 200; i++) { const x = i / 200; u.push([-95 + 190 * x, -42 - 7 * Math.sin(x * Math.PI * 3)]); } return [t, u]; };
const gribouillis = () => { const T = []; for (let k = 0; k < 7; k++) { let x = -80 + 160 * g(), y = -55 + 110 * g(), a = g() * 7; const t = []; for (let i = 0; i < 260; i++) { a += (g() - 0.5) * 1.1; x += Math.cos(a) * 1.7; y += Math.sin(a) * 1.7; if (Math.abs(x) > 115) a = Math.PI - a; if (Math.abs(y) > 80) a = -a; t.push([x, y]); } T.push(t); } return T; };
const SIX = { voilier: A.DESSINS.voilier, chat: A.DESSINS.chat, marguerite: A.DESSINS.marguerite, spirale, ecriture, gribouillis };

/* la machine dessine un programme entier ; rend les traits tels que l'encre les reçoit */
function jouer() {
  A.aller(0); let n = 0; while (E.mode === 'dessine' && n++ < 2e5) A.pas(1 / 30);
  const T = []; let c = null; for (const s of E.encre) { if (s[0] === s[2] && s[1] === s[3]) { c = [[s[0], s[1]]]; T.push(c); } else if (c) c.push([s[2], s[3]]); }
  return { T, duree: n / 30 };
}
const sortie = {};
console.log('dessin        traits  long.mm  tours cames  calcul   | écart à la machine (jeu compris), mm      % largeur      | pente max (bras, plume)');
for (const [nom, f] of Object.entries(SIX)) {
  const t0 = Date.now(), voulu = f();
  A.creer({ debut: 0 });
  const ok = A.dessin(voulu, { nom, libre: !A.DESSINS[nom] }); const ms = Date.now() - t0;
  verif(ok, nom + ' : compilation');
  A.passerTaille(); const P = A.programme(); E.encre.length = 0;
  const { T, duree } = jouer(), e = A.ecart(P.traits, T), pr = A.pentes({ K: P.K, cames: P.slots.map((l) => l.map((c) => c.R)) });
  console.log(nom.padEnd(14), String(P.traits.length).padStart(5), String(Math.round(P.longueur)).padStart(8), String(P.K).padStart(6), String(P.K * 3).padStart(5), (ms + ' ms').padStart(8), ' | moy', e.moy.toFixed(2), 'p99', e.p99.toFixed(2), 'max', e.max.toFixed(2), '   ', (100 * e.moy / L).toFixed(2), (100 * e.p99 / L).toFixed(2), (100 * e.max / L).toFixed(2), '  |', pr.map((x) => x.toFixed(0)).join(' '), ' dessiné en', duree.toFixed(0), 's');
  verif(100 * e.p99 / L < 0.5, nom + ' : écart p99 ≥ 0,5 % de la feuille'); verif(100 * e.max / L < 1.1, nom + ' : écart maximal ' + e.max.toFixed(1) + ' mm');
  verif(Math.max(pr[0], pr[1]) < 56 && pr[2] < 62, nom + ' : pente qui coincerait ' + pr.map((x) => x.toFixed(0)));
  sortie[nom] = { voulu: P.traits, lu: T, ecart: { moy: e.moy, p99: e.p99, max: e.max } };
}

/* déranger : un creux limé déforme le dessin, au même endroit à chaque passage ; « réparer » rend le dessin */
A.creer({ debut: 0 });
const ref = jouer().T;
A.limer(0, 0, 1.2, 3); A.limer(0, 0, 1.2, 3); const d1 = jouer().T, d2 = jouer().T;
const e1 = A.ecart(ref, d1), e12 = A.ecart(d1, d2);
console.log('lime : écart', e1.max.toFixed(1), 'mm ; entre deux passages', e12.max.toFixed(2), 'mm'); verif(e1.max > 3, 'la lime ne change rien'); verif(e12.max < 0.9, 'la lime ne déforme pas pareil à chaque passage');
A.reparer(); verif(A.ecart(ref, jouer().T).max < 0.9, 'réparer après la lime'); verif(!E.derange, 'réparer : encore dérangé');
A.decaler(1, 1, 2); const e2 = A.ecart(ref, jouer().T); console.log('décalage de deux crans : écart', e2.max.toFixed(1), 'mm'); verif(e2.max > 3, 'le décalage ne change rien'); A.reparer();
A.echanger(0, 0, 0, 1); const e3 = A.ecart(ref, jouer().T); console.log('deux étages échangés : écart', e3.max.toFixed(1), 'mm'); verif(e3.max > 8, 'l’échange ne change rien'); A.reparer(); verif(A.ecart(ref, jouer().T).max < 0.9, 'réparer après tout');
A.regulateur(3); E.vitesse === 3 || verif(false, 'régulateur'); A.aller(0); let n = 0; while (E.mode === 'dessine') { A.pas(1 / 30); n++; } console.log('régulateur à 3 : dessiné en', (n / 30).toFixed(0), 's'); A.regulateur(1);

/* la taille, entière, au pas de la machine : les cames finies sont bien celles du calcul */
A.dessin([[[-60, 0], [0, 50], [60, 0], [-60, 0]]], { libre: false }); const P = A.programme(); let t = 0; while (E.mode === 'taille' && t < 600) { A.pas(1 / 30); t += 1 / 30; }
console.log('taille de', P.K * 3, 'cames en', t.toFixed(0), 's'); verif(E.mode === 'dessine', 'la taille ne finit pas');
verif(P.slots.every((l, k) => l.every((c, j) => c.R.every((r, i) => r === P.final[k][j][i]))), 'came taillée ≠ came calculée');
/* liste de points coupée par des null, gribouillis hors de la feuille, point seul */
verif(A.dessin([[0, 0], [30, 10], null, [400, 400], null, [-20, -20], [-20, 30]]), 'liste coupée par des null'); A.passerTaille(); verif(jouer().T.length >= 2, 'traits perdus');
verif(!A.dessin([]), 'dessin vide accepté');

/* rien n'est truqué : deux roues engrenées ont le même module et leurs axes à m(z1+z2)/2 ; le moteur du module n'y trouve rien à redire */
A.creer(); const d = A.donnees(), par = new Map(d.pieces.map((p) => [p.id, p])), ar = new Map(d.arbres.map((a) => [a.id, a]));
for (const l of d.liaisons.filter((l) => l.type === 'engrene')) { const a = par.get(l.a), b = par.get(l.b), u = ar.get(a.arbre).p, v = ar.get(b.arbre).p, e = Math.hypot(u[0] - v[0], u[1] - v[1]); verif(a.module === b.module && Math.abs(e - a.module * (a.dents + b.dents) / 2) < 0.02, 'engrènement ' + l.a + '-' + l.b + ' : entraxe ' + e.toFixed(2)); }
require('./ro-moteur.js'); const mo = RO.moteur.creer(d); verif(!mo.etat.bloque.length && !mo.etat.nonEngrenes.length, 'le moteur trouve un blocage : ' + mo.etat.bloque + ' ' + mo.etat.nonEngrenes);
console.log('train :', d.liaisons.filter((l) => l.type === 'engrene').length, 'engrènements vérifiés,', d.pieces.filter((p) => p.type === 'came').length, 'cames dans les données');

/* les formes de la scène */
A.creer(); const m = A.scene.essaiMailles(); console.log('scène :', m.objets, 'objets ; triangles de loin', m.triangles[0], ', moyens', m.triangles[1], ', tout près', m.triangles[2], ', en silhouette (ombre)', m.ombre, '; le plus gros', m.plusGros.join(' ')); verif(m.ombre < 25000, 'silhouettes trop lourdes : ' + m.ombre);
verif(m.triangles[1] < 230000, 'trop de triangles');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(sortie));
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout est bon'); process.exitCode = rates ? 1 : 0;

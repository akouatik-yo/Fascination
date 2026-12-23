/* La Grimace : essais du suivi, de la calibration et des filtres, sous Node (node essais-visage.mjs). La lecture des images, elle, s'essaie dans un navigateur. */
import fs from 'node:fs'; import vm from 'node:vm';
const W = { performance, console, setInterval() {}, setTimeout() {}, clearInterval() {}, clearTimeout() {} }; W.window = W; vm.createContext(W); vm.runInContext(fs.readFileSync(new URL('lu-visage.js', import.meta.url), 'utf8'), W);
const { suivi, visage } = W.LU.visage.outils; let bon = 0, faux = 0; const dit = (n, ok, x) => { ok ? bon++ : faux++; console.log((ok ? 'oui  ' : 'NON  ') + n + (x == null ? '' : ' : ' + x)); };
let g = 5; const al = () => (g = (g * 16807) % 2147483647) / 2147483647 - .5;
const C0 = { bouche: .003, levres: .01, moue: .01, entonnoir: 0, sourire: .01, largeur: .55, bas: 1.18, joue: .9, joue2: .8, gonfle: 0, dedans: .02, dehors: .02, fronces: .01, sourcil: .3, oeilG: .04, oeilD: .03, nez: 0, grand: 0, roulis: 1, lacet: 0, tangage: -4 };
const br = (x, y, q, plus) => ({ x, y, t: q.t || .09, c: Object.fromEntries(Object.entries(Object.assign({}, C0, plus)).map(([k, v]) => [k, v + al() * .01])), s: q.s.map((v) => v * (1 + al() * .05)), h: q.h.map((c) => c.map((v) => v + al() * 14)), cadre: null });
const GENS = [{ s: [.33, .48, .30, 1.62, .62], h: [[150, 30, 30], [60, 40, 30], [200, 150, 130]] }, { s: [.34, .52, .33, 1.70, .66], h: [[40, 60, 140], [180, 150, 100], [210, 165, 140]] }, { s: [.36, .44, .31, 1.75, .55], h: [[60, 120, 60], [40, 30, 30], [170, 120, 95]] }, { s: [.32, .50, .35, 1.60, .70], h: [[220, 220, 215], [160, 160, 165], [215, 170, 150]] }];
const PAS = 70;   // une lecture toutes les 70 ms

{ /* calibration, niveaux, croisement */
  const T = suivi(4); let t = 0; const pousse = (l, n) => { let V; for (let k = 0; k < n; k++) { t += PAS; V = T.lire(l(k / n), t); } return V; };
  let V = pousse(() => [br(.3, .5, GENS[0]), br(.7, .5, GENS[1])], 34); dit('deux visages calibrés en deux secondes et demie', V.length === 2 && V.every((q) => q.etat === 'joue'));
  const id0 = V.find((q) => q.x < .5).id;
  V = pousse(() => [br(.3, .5, GENS[0], { bouche: .55 }), br(.7, .5, GENS[1])], 12); dit('la bouche ouverte de l’un ne fait rien chez l’autre', V.find((q) => q.id === id0).v.bouche > .85 && V.find((q) => q.id !== id0).v.bouche < .05, V.map((q) => q.v.bouche.toFixed(2)).join(' / '));
  V = pousse(() => [br(.3, .5, GENS[0], { bouche: .28 }), br(.7, .5, GENS[1])], 12); const m = V.find((q) => q.id === id0).v.bouche; dit('à moitié ouverte : un niveau au milieu', m > .35 && m < .65, m.toFixed(2));
  V = pousse((u) => [br(.3 + .4 * u, .5, GENS[0]), br(.7 - .4 * u, .52, GENS[1])], 22); dit('croisement lent, les deux toujours vus', V.length === 2 && V.find((q) => q.id === id0).x > .6);
  V = pousse((u) => { const a = br(.7 - .4 * u, .5, GENS[0]), b = br(.3 + .4 * u, .5, GENS[1]); return Math.abs(u - .5) < .2 ? [b] : [a, b]; }, 26); dit('croisement, l’un caché 0,7 s derrière l’autre', V.filter((q) => q.etat !== 'absent').length === 2 && V.find((q) => q.id === id0).x < .4);
  V = pousse(() => [br(.7, .5, GENS[1])], 12); const abs = V.find((q) => q.id === id0); dit('visage parti : absent, tout à zéro', abs.etat === 'absent' && abs.a('bouche', t) === 0);
  V = pousse(() => [br(.45, .45, GENS[0]), br(.7, .5, GENS[1])], 8); dit('revenu ailleurs : même tête, sans recalibrer', V.find((q) => q.id === id0).etat === 'joue' && Math.abs(V.find((q) => q.id === id0).x - .45) < .02 && V.length === 2);
}
{ /* quatre personnes, permutation aléatoire de l'ordre de lecture, tout le monde bouge */
  const T = suivi(4); let t = 0, V, suiv = {}, erreurs = 0; const X = [.15, .38, .62, .86]; for (let k = 0; k < 400; k++) { t += PAS; const l = GENS.map((q, i) => ({ q, i, b: br(X[i] + .10 * Math.sin(k * .06 + i * 1.7), .5 + .04 * Math.sin(k * .05 + i), q) })).sort(() => al()); V = T.lire(l.map((o) => o.b), t); for (const o of l) { const v = V.find((w) => Math.abs(w.x - o.b.x) < 1e-6); if (!v) { erreurs++; continue; } if (suiv[o.i] == null) suiv[o.i] = v.id; else if (suiv[o.i] !== v.id) erreurs++; } } dit('quatre personnes, 400 lectures dans le désordre : aucune confusion', erreurs === 0, erreurs + ' erreur(s)'); V = T.lire(GENS.concat(GENS[0]).map((q, i) => br(.1 + i * .2, .5, q)), t + 70); dit('un cinquième visage ne casse rien', V.length === 4);
}
{ /* joues, moue, clins d'œil, clignements */
  const V = visage(0); let t = 0; const q = GENS[0], va = (plus, n) => { for (let k = 0; k < n; k++) { t += PAS; V.lire(br(.5, .5, q, plus), t); } return V.v; }; va({}, 34);
  let v = va({ moue: .98, bas: 1.29, joue2: .85 }, 10); dit('joues gonflées : joues, pas moue', v.joues > .8 && v.moue < .15, v.joues.toFixed(2) + ' / ' + v.moue.toFixed(2)); va({}, 10);
  v = va({ moue: .98, bas: 1.16 }, 10); dit('moue : moue, pas joues', v.moue > .8 && v.joues < .15, v.moue.toFixed(2) + ' / ' + v.joues.toFixed(2)); va({}, 10); V.clins.length = 0;
  va({ oeilG: .47 }, 4); va({}, 5); va({ oeilD: .5 }, 4); va({}, 5); dit('deux clins d’œil, gauche puis droite', V.clins.map((c) => c.o).join() === 'g,d', V.clins.map((c) => c.o + c.force.toFixed(1)).join()); V.clins.length = 0;
  for (let k = 0; k < 6; k++) { va({ oeilG: .5, oeilD: .5 }, 2); va({}, 9); } dit('six clignements naturels : aucun clin d’œil, aucun gong', V.clins.every((c) => c.o === 'tic'), V.clins.map((c) => c.o).join()); V.clins.length = 0;
  va({ oeilG: .5, oeilD: .5 }, 10); va({}, 5); dit('yeux fermés longtemps : gong à la réouverture', V.clins.some((c) => c.o === 'deux')); let max = 0; for (let k = 0; k < 300; k++) { va({}, 1); max = Math.max(max, ...Object.values(V.v).map(Math.abs)); } dit('vingt secondes au repos : rien ne bouge', max < .06, max.toFixed(3));
  for (let k = 0; k < 40; k++) { va({ bouche: .22 }, 6); va({}, 6); } v = va({ bouche: .22 }, 8); dit('petite bouche : la plage s’est adaptée', v.bouche > .5, v.bouche.toFixed(2)); dit('lecture arrêtée : le niveau s’éteint', V.a('bouche', t + 60) > .4 && V.a('bouche', t + 900) === 0);
}
console.log(bon + ' bons, ' + faux + ' faux'); process.exit(faux ? 1 : 0);

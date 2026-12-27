/* Essais des serrures : chacune s'ouvre par la bonne manœuvre et par elle seulement (200 graines). node essai-serrures.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('./ro-base.js'); require('./ro-formes.js'); require('./ro-pieces.js'); const RO = require('./ro-serrures.js');
const Q = RO.serrures.calcul, { G, C, H, P } = Q, PI = Math.PI, T = 2 * PI, N = +process.argv[2] || 200;
let ko = 0, n = 0; const vrai = (x, quoi) => { n++; if (!x) { ko++; if (ko < 15) console.log('  RATÉ', quoi); } };
const vivre = (L, s) => { for (let t = 0; t < s; t += 1 / 30) L.pas(1 / 30); };
const sons = {}; RO.ecouter('son', (e) => { sons[e.genre] = (sons[e.genre] || 0) + 1; });
const alea = RO.graine(4242);

/* goupilles */
const clef = (L, k) => { L.tourner(0); vivre(L, 2); L.enfoncer(0); vivre(L, 2); L.prendre(k); L.enfoncer(1); vivre(L, 1.5); L.tourner(1); vivre(L, 2); return L.ouverte; };
for (let g = 1; g <= N; g++) { const L = Q.goupilles(g);
  for (let k = 0; k < 4; k++) { vrai(clef(L, k) === (k === L.bonne), `goupilles ${g} clé ${k}`); if (k !== L.bonne) vrai(L.angle < 0.05, `goupilles ${g} butée`); }
  /* l'ébauche : fermée, puis limée cran par cran au bon code */
  L.tourner(0); vivre(L, 2); L.enfoncer(0); vivre(L, 2); vrai(!clef(L, 4) || L.code.every((c) => !c), `goupilles ${g} ébauche`); L.tourner(0); vivre(L, 2); L.enfoncer(0); vivre(L, 2);
  L.code.forEach((c, j) => { for (let q = 0; q < c; q++) L.tailler(j); }); vrai(clef(L, 4), `goupilles ${g} clé taillée`);
  /* au doigt : sans tension rien ne reste ; sous tension, seule celle qui coince prend */
  const M = Q.goupilles(g), h = (i) => -M.lk[i] - G.bas;
  for (let i = 0; i < 5; i++) { M.pousser(i, h(i)); M.lacher(); } vrai(M.a.nombre() === 0, `goupilles ${g} sans tension`);
  M.tension(true); vivre(M, 1); vrai(!M.ouverte && M.angle < 0.05, `goupilles ${g} tension seule`);
  for (let k = 0; k < 5; k++) { const i = M.a.coince(); for (let j = 0; j < 5; j++) if (j !== i && !M.a.pose[j]) { M.pousser(j, h(j)); M.lacher(); vrai(!M.a.pose[j], `goupilles ${g} hors d'ordre`); }
    for (let y = 0; y <= h(i); y += 1) { M.pousser(i, y); if (M.a.pose[i]) break; } M.lacher(); vivre(M, 0.2); vrai(M.a.pose[i] && M.a.nombre() === k + 1, `goupilles ${g} accroche ${k}`); if (k < 4) vrai(!M.ouverte, 'tôt'); }
  vivre(M, 2); vrai(M.ouverte, `goupilles ${g} au doigt`); M.tension(false); vivre(M, 2); vrai(!M.ouverte && M.a.nombre() === 0, `goupilles ${g} relâche`);
  /* poussée trop haut : bloquée, jamais ouverte tant qu'on ne relâche pas */
  const O = Q.goupilles(g); O.tension(true); const i = O.a.coince(); O.pousser(i, -O.lk[i] - G.bas + 14); O.lacher(); vrai(O.a.trop === i && O.a.coince() === undefined, `goupilles ${g} trop haut`);
}
{ const L = Q.goupilles(11); let q = 0; for (let k = 0; k < 3125; k++) { const c = [0, 1, 2, 3, 4].map((i) => Math.floor(k / 5 ** i) % 5); if (L.ouvreAvec(c)) { q++; vrai(c.join() === L.code.join(), 'goupilles autre code'); } } vrai(q === 1, `goupilles : ${q} clé(s) sur 3125`); }

/* cadenas */
for (let g = 1; g <= N; g++) { const L = Q.cadenas(g); const essayer = (c) => { L.fermer(); vivre(L, 2); c.forEach((v, i) => L.composer(i, v)); vivre(L, 3); L.tirer(true); vivre(L, 2); const r = L.ouverte; L.tirer(false); return r; };
  for (let k = 0; k < 8; k++) { const c = L.code.slice(); const i = Math.floor(alea() * 4); c[i] = k < 4 ? L.faux[i] : (c[i] + 1 + Math.floor(alea() * 9)) % 10; vrai(!essayer(c), `cadenas ${g} faux ${c}`); }
  vrai(essayer(L.code), `cadenas ${g} bon`);
  if (g <= 5) { let q = 0; L.ouverte = false; for (let k = 0; k < 1e4; k++) { for (let i = 0; i < 4; i++) L.roue[i] = -(Math.floor(k / 10 ** i) % 10) * C.cran; if (L.alignee()) q++; } vrai(q === 1, `cadenas ${g} : ${q} sur 10000`); }
}

/* gorges */
for (let g = 1; g <= N; g++) { const L = Q.gorges(g);
  const tour = (k) => { L.refermer(); L.enfoncer(0); vivre(L, 2); L.prendre(k); L.enfoncer(1); vivre(L, 2); L.tourner(PI); vivre(L, 4); return L.ouverte; };
  for (let k = 0; k < 3; k++) { vrai(tour(k) === (k === L.bonne), `gorges ${g} clé ${k} ${L.pene}`); if (k !== L.bonne) vrai(L.pene === 0 && L.angle < 0, `gorges ${g} butée`); else { L.tourner(-PI); vivre(L, 4); vrai(L.pene === 0 && !L.ouverte, `gorges ${g} referme`); } }
  let q = 0; for (let k = 0; k < 1024; k++) if (L.passe([0, 1, 2, 3, 4].map((i) => 1 + (Math.floor(k / 4 ** i) % 4)))) q++; vrai(q === 1, `gorges ${g} : ${q} clés`);
  const M = Q.gorges(g); M.tension(true); vivre(M, 1); vrai(!M.ouverte, 'gorges tension seule');
  for (let k = 0; k < 5; k++) { const i = M.a.coince(); const j = (i + 1) % 5; if (!M.a.pose[j]) { M.pousser(j, M.code[j] * H.pas); M.lacher(); vrai(!M.a.pose[j], 'gorges hors ordre'); } for (let y = 0; y <= 48; y++) { M.pousser(i, y); if (M.a.pose[i]) break; } M.lacher(); vivre(M, 0.3); vrai(M.a.nombre() === k + 1, `gorges ${g} accroche`); if (k < 4) vrai(!M.ouverte, 'gorges tôt'); }
  vivre(M, 3); vrai(M.ouverte, `gorges ${g} au doigt ${M.pene}`);
}

/* coffre */
const faire = (L, pas) => { for (const [v, s, k] of pas) { L.composer(v, s, k); vivre(L, 40); } L.tournerVolant(P.volant); vivre(L, 4); L.ouvrirPorte(1); vivre(L, 12); return L.ouverte; };
for (let g = 1; g <= N; g++) { const L = Q.coffre(g); vrai(!L.alignee(), `coffre ${g} fermé au départ`);
  vrai(faire(L, L.manoeuvre()), `coffre ${g} ${L.comb} : barre ${L.barre} faces ${[0, 1, 2].map(L.face)}`);
  const [a, b, c] = L.comb, essais = [[[a + 3, 1, 4], [b, -1, 3], [c, 1, 2], [0, -1, 1]], [[a, 1, 4], [b - 3, -1, 3], [c, 1, 2], [0, -1, 1]], [[a, 1, 4], [b, -1, 3], [c + 4, 1, 2], [0, -1, 1]],
    [[a, -1, 4], [b, 1, 3], [c, -1, 2], [0, 1, 1]], [[b, 1, 4], [a, -1, 3], [c, 1, 2], [0, -1, 1]], [[b, -1, 3], [c, 1, 2], [0, -1, 1]], [[c, 1, 2], [0, -1, 1]], [[a, 1, 4], [c, 1, 2], [0, -1, 1]]];
  essais.forEach((e, i) => { const M = Q.coffre(g); vrai(!faire(M, e.map(([v, s, k]) => [(v + 100) % 100, s, k])) && M.volant < 0.04 && M.porte === 0, `coffre ${g} essai ${i}`); });
}
/* bielles, pênes et engrenages */
{ let emax = 0; const s0 = P.coulisse(0), s1 = P.coulisse(P.couronne);
  for (let k = 0; k <= 100; k++) { const a = -P.couronne * k / 100, s = P.coulisse(a); emax = Math.max(emax, Math.abs(Math.hypot(s - P.Rc * Math.cos(a), -P.Rc * Math.sin(a)) - P.Lb)); }
  vrai(emax < 1e-9, 'longueur de bielle ' + emax); vrai(s0 + 190 > 552 - 16 && s0 + 190 < 556, `pêne sorti ${s0 + 190}`); vrai(s1 + 190 < 496, `pêne rentré ${s1 + 190}`);
  vrai((P.zs + P.zr) % 3 === 0 && P.m * (P.zs + P.zp) / 2 === 112.5 && P.m * (P.zr - P.zp) / 2 === 112.5, 'train épicycloïdal');
  const mod1 = (x) => ((x % 1) + 1) % 1, ecart = (x, y) => Math.abs(mod1(x - y + 0.5) - 0.5);
  const beta = [0, 1, 2].map((i) => i * T / 3 + PI), ph = (b) => mod1(0.5 - mod1(b / (T / P.zs))), th0 = beta.map((b) => b + PI - (T / P.zp) * ph(b)), r0 = beta[0] - (T / P.zr) * ph(beta[0]);
  for (let v = 0; v < 2; v += 0.173) beta.forEach((b, i) => { const s = v, p = th0[i] - v * P.zs / P.zp, r = r0 - v * P.rapport, fs = mod1((b - s) / (T / P.zs)), fp = mod1((b + PI - p) / (T / P.zp)), fr = mod1((b - r) / (T / P.zr));
    vrai(ecart(fs + fp, 0.5) < 1e-6, `soleil-satellite ${i}`); vrai(ecart(fr, fp) < 1e-6, `satellite-couronne ${i} ${fr} ${fp}`); });
  console.log(`course des pênes ${(s0 - s1).toFixed(1)} mm, volant ${(P.volant * 180 / PI).toFixed(0)} degrés, couronne ${(P.couronne * 180 / PI).toFixed(0)} degrés`); }
console.log('sons annoncés', JSON.stringify(sons));
console.log(`${n - ko}/${n} vérifications, ${N} graines`); process.exit(ko ? 1 : 0);

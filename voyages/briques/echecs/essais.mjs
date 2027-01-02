// echecs · essais sans écran : comptage des coups (perft) et cent parties par jeu. node essais.mjs [parties]
import { readFileSync as lire } from 'node:fs';
import vm from 'node:vm';
const f = (p) => lire(new URL(p, import.meta.url), 'utf8');
const N = +(process.argv[2] || 100);
let rates = 0; const verif = (ok, nom) => { if (!ok) { rates++; console.log('RATÉ', nom); } };
const bac = () => { const c = { console, Date, Math }; c.self = c; c.window = c; c.postMessage = () => {}; vm.createContext(c); return c; };
const c = bac();
vm.runInContext(`(function(g){var exports={};\n${f('vendor/chess.cjs.js')}\ng.ECChess=exports;})(self);`, c);
vm.runInContext(f('vendor/garbochess.js') + '\n;\n' + f('ec-dames.js') + '\n;\n' + f('ec-ia.js'), c);
const Chess = c.ECChess.Chess, dames = c.EC.dames;
// ── perft : les nombres publiés (positions de référence)
const POS = [
  ['départ', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['roques et prises', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['en passant', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]]
];
const perft = (ch, d) => { const L = ch.moves(); if (d === 1) return L.length; let n = 0; for (const m of L) { ch.move(m); n += perft(ch, d - 1); ch.undo(); } return n; };
for (const [nom, fen, att] of POS) {
  const d = att.length, n = perft(new Chess(fen), d); verif(n === att[d - 1], `perft chess.js ${nom} : ${n} au lieu de ${att[d - 1]}`);
  c.fen = fen; c.d = d;
  const g = vm.runInContext(`ResetGame();InitializeFromFen(fen);(function P(d){var L=GenerateValidMoves();if(d===1)return L.length;var n=0;for(var i=0;i<L.length;i++){MakeMove(L[i]);n+=P(d-1);UnmakeMove(L[i]);}return n;})(d)`, c);
  verif(g === att[d - 1], `perft Garbochess ${nom} : ${g} au lieu de ${att[d - 1]}`);
  console.log('perft', nom, 'profondeur', d, ':', n, '(règles)', g, '(adversaire)');
}
// ── échecs : N parties jouées par l'adversaire lui-même, chaque coup vérifié par les règles
let rendu = null; c.postMessage = (m) => { rendu = m; };
const DEPART = POS[0][1], bilan = {}; let coups = 0, refus = 0;
for (let p = 0; p < N; p++) {
  const ch = new Chess(), L = [], niv = [1 + p % 2, p % 50 === 0 ? 3 : 1];
  while (!ch.isGameOver() && L.length < 400) {
    const legaux = ch.moves({ verbose: true }).map((m) => ({ uci: m.from + m.to + (m.promotion || ''), prise: !!m.captured }));
    rendu = null; c.onmessage({ data: { jeu: 'echecs', id: 1, niveau: niv[L.length % 2], fen0: DEPART, coups: L.slice(), legaux } });
    if (!rendu || !legaux.some((m) => m.uci === rendu.coup)) { refus++; break; }
    const u = rendu.coup; ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); L.push(u); coups++;
  }
  const k = ch.isCheckmate() ? 'mat' : ch.isStalemate() ? 'pat' : ch.isThreefoldRepetition() ? 'répétition' : ch.isInsufficientMaterial() ? 'matériel' : ch.isDraw() ? 'cinquante coups' : 'interrompue';
  bilan[k] = (bilan[k] || 0) + 1;
}
verif(!refus, 'coup illégal rendu aux échecs : ' + refus);
console.log('échecs', N, 'parties', coups, 'demi-coups', JSON.stringify(bilan));
// ── dames : cas de règle, puis N parties
const pos = (t, trait = 1) => { const p = new Array(64).fill(0); for (const [f_, g, v] of t) p[f_ + 8 * g] = v; return { p, trait, calme: 0 }; };
let L = dames.coups(pos([[2, 2, 1], [3, 3, -1], [5, 5, -1], [0, 2, 1]])); verif(L.length === 1 && L[0].pris.length === 2, 'rafle obligatoire');
L = dames.coups(pos([[2, 2, 1], [1, 1, -1]])); verif(L.length === 1 && L[0].a === 0, 'prise en arrière');
L = dames.coups(pos([[0, 0, 2], [4, 4, -1]])); verif(L.length === 3 && L.every((x) => x.pris.length === 1), 'dame volante');
L = dames.coups(pos([[2, 2, 1], [3, 3, -1], [1, 3, -1], [1, 5, -1]])); verif(L.every((x) => x.pris.length === 2), 'prise majoritaire');
let s = dames.jouer(pos([[1, 5, 1], [2, 6, -1]]), dames.coups(pos([[1, 5, 1], [2, 6, -1]]))[0]); verif(s.p[3 + 56] === 2, 'couronnement');
const bd = {}; let cd = 0;
const force = [0, 0];
for (let p = 0; p < N; p++) {
  let e = dames.depart(), h = [dames.cle(e)], n = 0, fin = null;
  const niv = p % 10 === 0 ? [2, 1] : [1, 1];
  while ((fin = dames.fin(e, h)) === null && n < 600) {
    const L = dames.coups(e), m = dames.choisir(e, niv[(e.trait > 0) === (p % 20 < 10) ? 0 : 1]);
    const ok = L.some((x) => x.de === m.de && x.chemin.join() === m.chemin.join()); verif(ok, 'coup de dames illégal'); if (!ok) break;
    const avant = e.p.filter(Boolean).length; e = dames.jouer(e, m); verif(e.p.filter(Boolean).length === avant - m.pris.length, 'compte des nouks'); h.push(dames.cle(e)); n++; cd++;
  }
  if (p % 10 === 0) { const fort = p % 20 < 10 ? 1 : -1; force[0] += fin === fort ? 1 : 0; force[1] += fin === -fort ? 1 : 0; }
  const k = fin === null ? 'interrompue' : fin ? 'gagnée' : 'nulle'; bd[k] = (bd[k] || 0) + 1;
}
console.log('dames', N, 'parties', cd, 'demi-coups', JSON.stringify(bd), '· « bien réveillé » contre « à moitié endormi » :', force[0], 'gagnées,', force[1], 'perdues');
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout passe');
process.exit(rates ? 1 : 0);

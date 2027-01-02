/* De nombreuses parties sans écran : node essais.mjs */
await import('./ti-monde.js'); const TI = globalThis.TI;
let graine = 5; const al = () => (graine = graine * 16807 % 2147483647) / 2147483647;
function partie(bonds, jeu, max = 90) {
  const M = TI.monde({ bonds }); let claques = 0, t = 0;
  for (; t < max; t += 1 / 30) { const v = jeu(M, t); M.tourner(v / 30); M.pas(1 / 30); for (const e of M.ev) { if (e.k === 'etat' && e.x === 'claque') claques++; if (e.k === 'bond') return { t, claques, bond: true }; } M.ev.length = 0; }
  return { t, claques, bond: false };
}
const joueurs = {
  doux: () => .3 + al() * .1, 'doux puis lent à la fin': (M) => M.note > 22 ? .18 : .45, frénétique: () => 1.8, pressé: () => 1.0,
  hésitant: (M, t) => (t % 5 < 3 ? .35 : 0), 'au hasard': (M, t) => Math.max(0, .5 + .7 * Math.sin(t * .7) * Math.sin(t * .23)),
};
for (const b of [0, 2, 5, 6]) for (const [n, j] of Object.entries(joueurs)) {
  const L = Array.from({ length: 20 }, () => partie(b, j)), ok = L.filter((x) => x.bond);
  console.log(`bonds ${b} · ${n} : sort ${ok.length}/20${ok.length ? ` en ${(ok.reduce((s, x) => s + x.t, 0) / ok.length).toFixed(0)} s` : ''}, claque ${(L.reduce((s, x) => s + x.claques, 0) / 20).toFixed(1)}`);
}

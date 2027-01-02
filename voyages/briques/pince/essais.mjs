/* De nombreuses parties sans écran : node essais.mjs [parties] */
await import('./pi-peluches.js'); await import('./pi-monde.js');
const PI = globalThis.PI, N = +process.argv[2] || 60, tous = PI.PELUCHES.map((d) => d.id);
const bilan = [0, 0, 0, 0, 0], gagnes = {}; let fautes = 0, total = 0, vides = 0, pris = 0, long = 0, vidage = [];
for (let g = 1; total < N; g++) {
  const M = PI.monde({ graine: g * 977 }); M.remplir(tous); if (M.P.length !== tous.length) fautes++; for (let i = 0; i < 90; i++) M.pas(1 / 30); if (M.P.length !== tous.length) fautes++;
  for (let k = 0; k < 40 && M.P.length && total < N; k++, total++) {
    const P = M.P[(g * 7 + k * 5) % M.P.length];
    M.viser(P.c[0] + .02 * Math.sin(k), P.c[2] + .02 * Math.cos(k)); for (let i = 0; i < 90; i++) M.pas(1 / 30);
    M.ev.length = 0; M.descendre(); let t = 0, n = 0;
    while (M.pince.etat !== 'libre' && t < 30) { M.pas(1 / 30); t += 1 / 30; }
    for (let i = 0; i < 45; i++) M.pas(1 / 30);
    for (const e of M.ev) { if (e.k === 'gagne') { n++; gagnes[e.P.id] = (gagnes[e.P.id] || 0) + 1; } if (e.k === 'pris') pris++; if (e.k === 'vide') vides++; }
    long = Math.max(long, t); if (t >= 30) fautes++; bilan[Math.min(n, 4)]++;
    for (const Q of M.P) for (const p of Q.pts) if (!isFinite(p.x + p.y + p.z) || Math.abs(p.x) > .6 || p.y < -.95 || p.y > .8) fautes++;
    if (!M.P.length) vidage.push(k + 1);
  }
}
console.log(`${total} descentes ; gagnées 0:${bilan[0]} 1:${bilan[1]} 2:${bilan[2]} 3:${bilan[3]} 4+:${bilan[4]} ; saisies ${pris}, à vide ${vides}, plus long ${long.toFixed(1)} s, fautes ${fautes}`);
console.log('par peluche', JSON.stringify(gagnes), 'machine vidée après', vidage.join(' '));

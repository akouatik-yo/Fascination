/* Le sablier de l'appareil (mr-tas.js, mr-laiton.js) donné à Blender : même verre, même sable de départ, même monture.
   node sablier.cjs <sortie.json> : repère du verre (axe Y, col à 0), monture tournante et fixe, rayons du sable par anneaux. */
const fs = require('fs'), D = __dirname + '/../'; globalThis.window = undefined;
const MR = require(D + 'mr-base.js'); globalThis.MR = MR; require(D + 'mr-tas.js'); require(D + 'mr-laiton.js');
const M = globalThis.MR, N = M.TAS_N, L = M.TAS_L, dS = M.niveau(1, 0, .415), S = new M.Tas('cou', M.hasard(7)), R = new M.Tas('fond', M.hasard(8));
S.poser('cou', dS, (x, y, r) => .20 * Math.sin(x * 1.35 + y * .8 + .9) + .10 * Math.sin(y * 2.1 - x * .7 + 2.) - .34 * Math.exp(-r * r / .5) + .05); R.poser('fond', 0); R.verser(3.2, 1.35);
for (let i = 0; i < 260; i++) { R.couler(); if (i < 130) { S.verser(-.024, .3); S.couler(); } }
const profil = (T) => { const a = new Array(24).fill(0), c = new Array(24).fill(0); for (let k = 0; k < N * N; k++) { const r = Math.hypot((k % N + .5) * 2 * L / N - L, (Math.floor(k / N) + .5) * 2 * L / N - L), i = Math.floor(r * 10); if (i < 22) { a[i] += T.h[k]; c[i]++; } } return a.map((x, i) => [(i + .5) / 10, x / c[i]]).slice(0, 22); };
const A = M.laiton(), g = (G) => ({ pos: Array.from(G.pos, (x) => +x.toFixed(4)), ind: Array.from(G.ind) }), verre = []; for (let i = 0; i <= 120; i++) { const u = i / 60 - 1, y = M.BOUT * u; verre.push([M.rayonVerre(y), y]); }
fs.writeFileSync(process.argv[2], JSON.stringify({ tournant: g(A.tournant), fixe: g(A.fixe), verre, epais: M.EPAIS, bout: M.BOUT, haut: profil(S), bas: profil(R) }));
console.log('sablier', A.tournant.ind.length / 3, A.fixe.ind.length / 3, 'triangles', dS.toFixed(2), profil(R)[0], profil(S)[0], profil(S)[15]);

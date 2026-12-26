/* node bu-sculpt-essais.mjs : la géométrie des sculptures de savon */
import { createRequire } from 'node:module';
const G = createRequire(import.meta.url)('./bu-sculpt-geo.js').sculptGeo;
let ko = 0; const dire = (ok, t) => { console.log((ok ? 'ok   ' : 'ÉCHEC ') + t); if (!ok) ko++; };
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))))) * 180 / Math.PI;

/* caténoïde */
dire(Math.abs(G.ECART_LIMITE - 1.3255) < 2e-4, 'seuil H/R = ' + G.ECART_LIMITE.toFixed(4));
const R = 4;
for (const k of [0.3, 0.8, 1.2, 1.32]) {
  const H = k * R, c = G.col(R, H), m = G.meridienne(R, H, c, 48);
  dire(Math.abs(m[0] - R) < 1e-6 && Math.abs(m[1] + H / 2) < 1e-6 && Math.abs(m[48] - c) < 1e-9 && c / R > 0.55, 'H/R ' + k + ' : col ' + (c / R).toFixed(3) + ' R, bords sur les anneaux');
  const v = new Float64Array(m.length), r0 = G.effondrer(m.slice(), v, R, 0.5);
  if (k < 1.25) dire(Math.abs(r0.min - c) < 0.02 * R, 'H/R ' + k + ' : la dynamique reste sur la caténoïde (col ' + (r0.min / R).toFixed(3) + ')');
}
dire(G.col(R, 1.33 * R) === null, 'au-delà du seuil, aucune surface');
{
  const m = G.meridienne(R, 1.325 * R, G.col(R, 1.325 * R), 48), v = new Float64Array(m.length);
  for (let i = 0; i < m.length; i += 2) m[i + 1] *= 1.36 / 1.325;
  let t = 0, r; do { r = G.effondrer(m, v, R, 1 / 60); t += 1 / 60; } while (r.min > 0.08 * R && t < 4);
  dire(t > 0.15 && t < 2 && Number.isFinite(r.min), 'à 1,36 R le col se pince en ' + t.toFixed(2) + ' s, au point ' + r.ou + '/48');
}

/* le cube */
let t0 = Date.now(); const M = G.cube(4, 12);
for (let i = 0; i < 700; i++) G.tendre(M, 1.6);
console.log('cube : ' + M.P.length / 3 + ' sommets, ' + M.film.length + ' triangles, 700 balayages en ' + (Date.now() - t0) + ' ms');
dire(M.nf === 13, '13 films');
const P = (v) => [M.P[3 * v], M.P[3 * v + 1], M.P[3 * v + 2]], moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/* angle entre les trois films le long de chaque arête liquide (au milieu) */
const diedres = [];
for (const [v, a, b] of M.bord) {
  const t = moins(P(b), P(a)), lt = Math.hypot(...t); t.forEach((x, i) => { t[i] = x / lt; });
  const dirs = [...M.films[v]].map((f) => {
    const s = [0, 0, 0];
    for (let k = 0; k < M.film.length; k++) {
      if (M.film[k] !== f) continue; const tri = [M.T[3 * k], M.T[3 * k + 1], M.T[3 * k + 2]]; if (!tri.includes(v)) continue;
      const u = tri.includes(a) ? a : tri.includes(b) ? b : null; if (u === null) continue;
      const e = moins(P(u), P(v)), le = Math.hypot(...e) || 1; e.forEach((x, i) => { e[i] = x / le; });
      for (const o of tri) { if (o === v || o === u) continue; const d = moins(P(o), P(v)), p = d[0] * e[0] + d[1] * e[1] + d[2] * e[2], q = moins(d, e.map((x) => x * p)), l = Math.hypot(...q) || 1; q.forEach((x, i) => { s[i] += x / l; }); }
    }
    return s;
  });
  if (dirs.length === 3) diedres.push(deg(dirs[0], dirs[1]), deg(dirs[1], dirs[2]), deg(dirs[2], dirs[0]));
}
const mauvais = diedres.filter((x) => !Number.isFinite(x)).length; if (mauvais) console.log("non finis", mauvais, M.bord.length);
const moy = (l) => l.reduce((s, x) => s + x, 0) / l.length, ecart = (l, c) => moy(l.map((x) => Math.abs(x - c)));
dire(diedres.length > 60 && ecart(diedres, 120) < 4, 'jonctions : ' + moy(diedres).toFixed(1) + '° en moyenne, écart moyen à 120° de ' + ecart(diedres, 120).toFixed(1) + '° sur ' + diedres.length + ' mesures');
/* sommets du carré : quatre arêtes liquides à 109,5° */
const nv = M.P.length / 3, angles = []; let sommets = 0;
const liq = (u, v) => [...M.films[u]].filter((f) => M.films[v].has(f)).length >= 3;
for (let v = 0; v < nv; v++) {
  if (M.films[v].size < 6) continue; sommets++;
  const dirs = [];
  for (let k = M.debut[v]; k < M.debut[v + 1]; k++) {
    let u = M.vois[k]; if (!liq(v, u)) continue; let avant = v;
    for (let s = 0; s < 1; s++) { for (let q = M.debut[u]; q < M.debut[u + 1]; q++) { const z = M.vois[q]; if (z !== avant && z !== v && liq(u, z)) { avant = u; u = z; break; } } }
    dirs.push(moins(P(u), P(v)));
  }
  for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) angles.push(deg(dirs[i], dirs[j]));
}
dire(sommets === 4 && angles.length === 24 && ecart(angles, 109.47) < 7, sommets + ' sommets, angles entre arêtes : ' + moy(angles).toFixed(1) + '°, écart moyen à 109,5° de ' + ecart(angles, 109.47).toFixed(1) + '°');
const cote = () => { let x = 0; for (let v = 0; v < nv; v++) if (M.films[v].size >= 6) x = Math.max(x, Math.abs(M.P[3 * v])); return x; };
const c0 = cote(); dire(c0 > 0.25 && c0 < 2.5, 'demi-côté du carré ' + c0.toFixed(2) + ' cm pour un cube de demi-côté 4');
/* tirer un coin */
const a0 = G.aire(M); M.coins[7][0] += 2; M.coins[7][1] += 2; G.suivre(M); for (let i = 0; i < 400; i++) G.tendre(M, 1.6);
dire(G.aire(M) > a0 && Number.isFinite(G.aire(M)), 'coin tiré : aire ' + a0.toFixed(0) + ' → ' + G.aire(M).toFixed(0) + ' cm²');
M.coins[7][0] -= 2; M.coins[7][1] -= 2; G.suivre(M); for (let i = 0; i < 700; i++) G.tendre(M, 1.6);
dire(Math.abs(G.aire(M) - a0) < 0.01 * a0, 'coin relâché : les films retrouvent leur aire (' + G.aire(M).toFixed(1) + ')');
/* crever */
for (const f of [M.filmCarre, 0, 5]) {
  const N = G.cube(4, 12); for (let i = 0; i < 400; i++) G.tendre(N, 1.6); const av = G.aire(N) - G.aire(N, f);
  N.vivant[f] = 0; G.lier(N); for (let i = 0; i < 700; i++) G.tendre(N, 1.6); const ap = G.aire(N);
  dire(Number.isFinite(ap) && ap < av - 0.5 && N.P.every((x) => Math.abs(x) < 4.01), 'film ' + f + ' crevé : les autres se réarrangent, ' + av.toFixed(0) + ' → ' + ap.toFixed(0) + ' cm²');
}

/* le robinet */
const C = G.calotte, a = 1.1;
for (const h of [0.2, 1.1, 4]) dire(Math.abs(C.hauteur(C.volume(h, a), a) - h) < 1e-9, 'hauteur retrouvée depuis le volume (h = ' + h + ')');
const V = [C.volume(C.deBoule(1.6, a), a), C.volume(C.deBoule(3.2, a), a)], tot = V[0] + V[1];
dire(C.pression(C.hauteur(V[0], a), a) > C.pression(C.hauteur(V[1], a), a), 'la petite est la plus sous pression : ' + C.pression(C.deBoule(1.6, a), a).toFixed(1) + ' Pa contre ' + C.pression(C.deBoule(3.2, a), a).toFixed(1));
let t = 0; const v0 = V[0]; while (t < 30) { G.robinet(V, a, 3, 1 / 60); t += 1 / 60; }
dire(Math.abs(V[0] + V[1] - tot) < 1e-9 * tot && V[0] < 0.05 * v0, 'la petite se vide dans la grande, volume conservé à ' + Math.abs(V[0] + V[1] - tot).toExponential(1));
dire(Math.abs(C.rayon(C.hauteur(V[0], a), a) / C.rayon(C.hauteur(V[1], a), a) - 1) < 0.02, 'à l\'équilibre les deux rayons de courbure sont égaux (' + C.rayon(C.hauteur(V[0], a), a).toFixed(2) + ' cm)');
/* même état à 16, 33 et 120 ms (pas fixes de 1/60 côté lieu) */
console.log(ko ? ko + ' échec(s)' : 'tout passe'); process.exit(ko ? 1 : 0);

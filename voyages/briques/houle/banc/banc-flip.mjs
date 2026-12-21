// Voyages — briques/houle · la fenêtre de particules (FLIP 2D) du bassin : node banc/banc-flip.mjs [--svg dossier]
import { noyau } from './charger.mjs';
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const dossier = args.includes('--svg') ? args[args.indexOf('--svg') + 1] : null;
const N = noyau(), NR = noyau(true);
const res = [];
const note = (nom, ok, d) => { res.push({ nom, ok, d }); console.log((ok ? 'PASSE ' : 'ÉCHEC ') + nom + ' — ' + d); };
const fmt = (x, k = 3) => x.toFixed(k);
// canal de 40 m, 0,5 m d'eau, pente 1/15 à partir de 25 m
function canal(Nn = N, pente = 1 / 15, d = 0.5) {
  const dx = 0.05, n = 800, z = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * dx; z[i] = x < 25 ? -d : -d + (x - 25) * pente; }
  return Nn.creer({ fond: { nx: n, ny: 1, dx, z, niveau: 0 }, manning: 0.01 });
}
const vues = [];
function vue(s, F, t, titre) {
  const W = 900, Hh = Math.round(W * (F.z1 - F.z0) / (F.x1 - F.x0));
  const X = (x) => (x / (F.x1 - F.x0)) * W, Y = (z) => Hh - (z / (F.z1 - F.z0)) * Hh;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}"><rect width="100%" height="100%" fill="#0b1820"/>`;
  let d = ''; for (let i = 0; i <= 200; i++) { const x = (F.x1 - F.x0) * i / 200, ii = Math.min(s.n - 1, Math.floor((F.x0 + x) / s.dx)); d += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(s.etat.b[ii] - F.z0).toFixed(1); }
  svg += `<path d="${d} L${W} ${Hh} L0 ${Hh}Z" fill="#cdb88f"/>`;
  for (let i = 0; i < F.nx; i++) for (let j = 0; j < F.nz; j++) if (F.air[j * F.nx + i]) svg += `<rect x="${X(i * F.cellule)}" y="${Y((j + 1) * F.cellule)}" width="${X(F.cellule) + 0.5}" height="${X(F.cellule) + 0.5}" fill="#ff7050" opacity=".6"/>`;
  for (let p = 0; p < F.n; p++) svg += `<circle cx="${X(F.x[p]).toFixed(1)}" cy="${Y(F.z[p]).toFixed(1)}" r="1.2" fill="${F.embrun[p] ? '#fff' : '#3fa9d6'}"/>`;
  for (let q = 0; q < F.bulles.n; q++) svg += `<circle cx="${X(F.bulles.x[q]).toFixed(1)}" cy="${Y(F.bulles.z[q]).toFixed(1)}" r="1.8" fill="none" stroke="#fff"/>`;
  vues.push({ nom: titre, svg: svg + `<text x="8" y="18" fill="#fff" font-size="14" font-family="sans-serif">${titre} — t = ${t.toFixed(2)} s, ${F.n} particules, ${F.bulles.n} bulles</text></svg>` });
}

/* 1. Repos : la surface et les particules tiennent */
{
  const s = canal(); const f = s.fenetre({ H: 0.22, qualite: 'moyenne' });
  for (let t = 0; t < 2; t += 0.02) s.pas(0.02);
  const F0 = s.fenetreEtat(true), n0 = F0.n; let s0 = 0; for (let i = 20; i < F0.nx * 0.6; i++) s0 += F0.surface[i]; s0 /= (F0.nx * 0.6 - 20);
  for (let t = 0; t < 4; t += 0.02) s.pas(0.02);
  const F = s.fenetreEtat(true); let s1 = 0; for (let i = 20; i < F.nx * 0.6; i++) s1 += F.surface[i]; s1 /= (F.nx * 0.6 - 20);
  let v2 = 0; for (let p = 0; p < F.n; p++) v2 += F.u[p] ** 2 + F.w[p] ** 2; const vr = Math.sqrt(v2 / F.n), c = Math.sqrt(9.81 * 0.5);
  note('Fenêtre au repos (de 2 à 6 s)', Math.abs(s1 - s0) < f.cellule && Math.abs(F.n / n0 - 1) < 0.05 && vr < 0.04 * c,
    `surface ${fmt((s1 - s0) * 100, 1)} cm (case de ${fmt(f.cellule * 100, 1)} cm), particules ${n0} → ${F.n}, vitesse quadratique moyenne ${fmt(vr, 3)} m/s (${fmt(vr / c * 100, 1)} % de √(gh)), poche d'air ${F.mesure.pocheAir} cases`);
}

/* 2 et 3. Onde solitaire A/d = 0,44 sur la pente 1/15 : couture avec le canal, puis vague plongeante */
for (const qualite of ['haute', 'moyenne', 'eco']) {
  const s = canal(); s.poserSolitaire(0.22, 12);
  const f = s.fenetre({ H: 0.22, qualite });
  const xa = 0.3 * (f.x1 - f.x0); let p1 = -1, pf = -1, poche = 0, tPoche = -1, bulles = 0, embruns = 0;
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < 9.6; t += 0.02) {
    s.pas(0.02);
    const F = s.fenetreEtat(qualite === 'haute');
    const e = s.etat.h[Math.floor((f.x0 + xa) / s.dx)] + s.etat.b[Math.floor((f.x0 + xa) / s.dx)];
    p1 = Math.max(p1, e); pf = Math.max(pf, F.surface[Math.floor(xa / F.cellule)] + F.z0);
    if (F.mesure.pocheAir > poche) { poche = F.mesure.pocheAir; if (tPoche < 0 && poche >= 3) tPoche = t; }
    bulles = Math.max(bulles, F.mesure.bulles); embruns = Math.max(embruns, F.mesure.embruns);
    if (qualite === 'haute' && [6.4, 6.8, 7.0, 7.2, 7.4, 7.7, 8.1, 8.8].some((v) => Math.abs(t - v) < 0.011)) vue(s, s.fenetreEtat(true), t, 'Onde solitaire, pente 1/15');
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 9.6;
  if (qualite === 'haute') note('Couture : la crête dans la fenêtre suit celle du canal', Math.abs(pf - p1) < 0.25 * 0.22 + f.cellule, `crête au tiers de la fenêtre : canal ${fmt(p1)} m, particules ${fmt(pf)} m (surface lue au sommet des particules, biais d'une demi-case ; écart ${fmt((pf - p1) / p1 * 100, 0)} %)`);
  note(`Vague plongeante, qualité ${qualite} (cases de ${fmt(f.cellule * 100, 1)} cm)`, poche >= 3 && bulles > 20, `poche d'air sous la lèvre : jusqu'à ${poche} cases (dès t = ${fmt(tPoche, 2)} s) ; ${bulles} bulles, ${embruns} embruns ; ${fmt(ms, 0)} ms de calcul par seconde simulée (bureau) → ralenti ×${ms < 700 ? 1 : ms < 1400 ? 0.5 : ms < 2800 ? 0.25 : 0.125}`);
}

/* 4. Déterminisme, et repli JS identique (courte partie) */
{
  const run = (Nn) => { const s = canal(Nn); s.poserSolitaire(0.22, 20); s.fenetre({ H: 0.22, qualite: 'eco' }); for (let k = 0; k < 120; k++) s.pas(0.02); const F = s.fenetreEtat(true); return F.x; };
  const a = run(N), b = run(N);
  note('Fenêtre : même partie deux fois, identique au bit', a.length === b.length && a.every((v, i) => Object.is(v, b[i])), `${a.length} particules`);
  const sr = canal(NR); note('Repli JS : pas de fenêtre (le canal garde les profils)', sr.fenetre({ H: 0.2 }) === null, 'fenetre() rend null sans WebAssembly');
}
const ok = res.filter((r) => r.ok).length;
console.log(`\n${ok} / ${res.length} essais passés`);
if (dossier) vues.forEach((v, i) => fs.writeFileSync(path.join(dossier, `banc-flip-${i}.svg`), v.svg));
process.exitCode = ok === res.length ? 0 : 1;

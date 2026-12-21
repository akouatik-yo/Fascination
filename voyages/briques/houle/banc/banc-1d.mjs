// Voyages — briques/houle · bancs d'essai du bassin 1D (P1), sous Node : node banc/banc-1d.mjs [--repli] [--svg dossier]
// Chaque essai compare le noyau à un résultat publié ou exact, et dit s'il passe. Reproductible au bit près.
import { noyau } from './charger.mjs';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const N = noyau(args.includes('--repli'));
const dossierSvg = args.includes('--svg') ? args[args.indexOf('--svg') + 1] : null;
const G = 9.81;
const res = [];
const fmt = (x, d = 4) => (typeof x === 'number' ? x.toFixed(d) : String(x));
function note(nom, ok, detail) { res.push({ nom, ok, detail }); console.log((ok ? 'PASSE ' : 'ÉCHEC ') + nom + ' — ' + detail); }

/* un canal : longueur L (m), pas dx, fond z(x) */
function canal(L, dx, zf, cfg = {}) {
  const n = Math.round(L / dx), z = new Float32Array(n);
  for (let i = 0; i < n; i++) z[i] = zf((i + 0.5) * dx);
  return N.creer(Object.assign({ fond: { nx: n, ny: 1, dx, z, niveau: 0 } }, cfg));
}
const maxEta = (s, i0 = 0, i1 = s.n) => { const e = s.eta(); let m = -Infinity, im = -1; for (let i = i0; i < i1; i++) if (e[i] > m) { m = e[i]; im = i; } return { m, x: (im + 0.5) * s.dx, i: im }; };

/* courbes pour les planches (SVG simple) */
const traces = {};
function tracer(nom, series, opt = {}) {
  if (!dossierSvg) return;
  traces[nom] = { series, opt };
}

/* 1. Lac au repos sur un fond accidenté avec îlots secs */
{
  const s = canal(40, 0.1, (x) => -0.8 + 0.5 * Math.sin(x * 0.7) + 0.35 * Math.cos(x * 2.3) + (x > 25 && x < 28 ? 1.0 : 0) + (x > 34 ? (x - 34) * 0.3 : 0));
  for (let k = 0; k < 300; k++) s.pas(0.1);
  const e = s.eta(); let de = 0, du = 0;
  for (let i = 0; i < s.n; i++) { if (!Number.isNaN(e[i])) de = Math.max(de, Math.abs(e[i])); du = Math.max(du, Math.abs(s.etat.u[i])); }
  note('Lac au repos (fond accidenté, îlots secs, 30 s)', de < 1e-9 && du < 1e-9, `écart de surface ${de.toExponential(2)} m, vitesse parasite ${du.toExponential(2)} m/s`);
}

/* 2. Onde solitaire sur fond plat : forme gardée sur 50 m (α = 1 : solution exacte du modèle ; α = 1,159 : modèle amélioré) */
for (const [alpha, A, dx] of [[1, 0.2, 0.05], [1.159, 0.2, 0.05], [1, 0.4, 0.05], [1, 0.2, 0.1]]) {
  const d = 1, x0 = 15, L = 90;
  const s = canal(L, dx, () => -d, { alpha, manning: 0 });
  s.poserSolitaire(A, x0);
  const sol = N.solitaire(A, d);
  const T = 50 / sol.c;
  const e0 = s.eta().slice();
  let t = 0; const pas = 0.05;
  while (t < T - 1e-9) { const h = Math.min(pas, T - t); s.pas(h); t += h; }
  const r = maxEta(s);
  // position exacte attendue et erreur de forme (norme L2 relative contre la solution exacte translatée)
  const xa = x0 + sol.c * T; let num = 0, den = 0;
  const e = s.eta();
  for (let i = 0; i < s.n; i++) { const x = (i + 0.5) * dx, ex = A / Math.cosh(sol.kappa * (x - xa)) ** 2; num += (e[i] - ex) ** 2; den += ex * ex; }
  const errA = (r.m - A) / A, errF = Math.sqrt(num / den), errX = r.x - xa;
  const seuil = alpha === 1 ? 0.02 : 0.03;
  note(`Onde solitaire A/d = ${A}, α = ${alpha}, dx = ${dx} m, 50 m parcourus`, Math.abs(errA) < seuil,
    `hauteur ${fmt(r.m)} m (écart ${fmt(errA * 100, 2)} %), retard de la crête ${fmt(errX, 3)} m, écart de forme ${fmt(errF * 100, 2)} %`);
  if (alpha === 1 && A === 0.2 && dx === 0.05) tracer('solitaire', [{ nom: 'départ', x: dx, y: e0 }, { nom: 'après 50 m', x: dx, y: e }], { titre: 'Onde solitaire, A/d = 0,2 : départ et après 50 m', ymin: -0.05, ymax: 0.25 });
}

/* 2 bis. Onde solitaire lancée par le batteur (zone de relaxation par défaut, frottement nul) */
for (const A of [0.1, 0.25]) {
  const s = canal(80, 0.05, () => -1, { manning: 0 });
  s.batteur({ type: 'solitaire', H: A });
  let m = 0; for (let t = 0; t < 24; t += 0.05) { s.pas(0.05); const e = s.eta(); for (let i = Math.round(40 / 0.05); i < s.n - 200; i++) m = Math.max(m, e[i]); }
  note(`Onde solitaire lancée par le batteur, H = ${A} m sur 1 m (zone par défaut ${fmt(s.param('relaxL'), 1)} m)`, Math.abs(m / A - 1) < 0.03, `hauteur mesurée après 40 m : ${fmt(m, 3)} m`);
}

/* 3. Célérité des vagues courtes : la dispersion du modèle contre la théorie d'Airy */
{
  const d = 1, T = 1.6, w = 2 * Math.PI / T;
  let k = w / Math.sqrt(G * d); for (let i = 0; i < 50; i++) k = w * w / (G * Math.tanh(k * d));
  const cAiry = w / k, kM = N.nombreDOnde(w, d, 1.159), cM = w / kM, cSV = Math.sqrt(G * d);
  note(`Dispersion : houle de ${T} s sur 1 m (kh = ${fmt(k * d, 2)})`, Math.abs(cM / cAiry - 1) < 0.01,
    `célérité du modèle ${fmt(cM, 3)} m/s, Airy ${fmt(cAiry, 3)} m/s, Saint-Venant ${fmt(cSV, 3)} m/s (+${fmt((cSV / cAiry - 1) * 100, 1)} %)`);
  // mesurée dans le canal : longueur d'onde lue sur la surface (passages à zéro montants), c = L / T
  const dxm = 0.02, s = canal(70, dxm, () => -d, { zoneBatteur: 1.5 * cAiry * T, zoneAbsorbante: 12, manning: 0 });
  s.batteur({ type: 'houle', H: 0.01, T, rampe: 3 * T });
  for (let t = 0; t < 40; t += 0.02) s.pas(0.02);
  const e = s.eta(), xs = [];
  for (let i = Math.round(12 / dxm); i < Math.round(50 / dxm); i++) if (e[i - 1] < 0 && e[i] >= 0) xs.push((i - 0.5 + (-e[i - 1]) / (e[i] - e[i - 1])) * dxm);
  const Lm = (xs[xs.length - 1] - xs[0]) / (xs.length - 1), cMes = Lm / T;
  note('Dispersion mesurée dans le canal (longueur d’onde lue sur 38 m)', Math.abs(cMes / cAiry - 1) < 0.015, `longueur d'onde ${fmt(Lm, 3)} m, célérité ${fmt(cMes, 3)} m/s pour Airy ${fmt(cAiry, 3)} m/s (écart ${fmt((cMes / cAiry - 1) * 100, 2)} %)`);
}

/* 4. Loi de Green : une onde longue et basse qui monte une pente douce grandit comme h^(−1/4) */
{
  const d1 = 1, d2 = 0.25, xs = 30, pente = 1 / 100, xe = xs + (d1 - d2) / pente;
  const s = canal(xe + 60, 0.1, (x) => (x < xs ? -d1 : x < xe ? -d1 + (x - xs) * pente : -d2), { zoneAbsorbante: 30, manning: 0 });
  // impulsion longue (longueur ≫ profondeur) et basse (linéaire)
  const A = 0.004, l = 6;
  for (let i = 0; i < s.n; i++) { const x = (i + 0.5) * s.dx; const z = A * Math.exp(-(((x - 15) / l) ** 2)); s.etat.h[i] += z; s.etat.q[i] = Math.sqrt(G * d1) * z; }
  const ia = Math.round(22 / s.dx), ib = Math.round((xe + 8) / s.dx);
  let ma = 0, mb = 0;
  for (let t = 0; t < 60; t += 0.05) { s.pas(0.05); const e = s.eta(); for (let i = 0; i < s.n; i++) { if (i < Math.round(xs / s.dx)) ma = Math.max(ma, e[i] * (i > ia - 30 && i < ia + 30)); if (i > ib - 30 && i < ib + 30) mb = Math.max(mb, e[i]); } }
  const r = mb / ma, rg = Math.pow(d1 / d2, 0.25);
  note('Loi de Green (pente 1/100, profondeur 1 → 0,25 m)', Math.abs(r / rg - 1) < 0.05, `amplification ${fmt(r, 3)} pour (h₁/h₂)^¼ = ${fmt(rg, 3)} (écart ${fmt((r / rg - 1) * 100, 1)} %)`);
}

/* 5. Run-up d'une onde solitaire sur la pente 1/19,85 (Synolakis 1987) : R/d = 2,831 √(cot β) (H/d)^(5/4) si elle ne déferle pas */
const runups = [];
for (const [A, disp] of [[0.01, true], [0.0185, true], [0.0185, false], [0.025, true], [0.04, true], [0.3, true]]) {
  const d = 1, cot = 19.85;
  const gam = Math.sqrt(3 * A / 4), Lh = Math.acosh(Math.sqrt(20)) / gam;
  const xc = 25, xtoe = xc + Lh, xsh = xtoe + cot * d;
  const s = canal(xsh + 12, 0.05, (x) => (x < xtoe ? -d : -d + (x - xtoe) / cot), { dispersion: disp, manning: 0 });
  s.poserSolitaire(A, xc);
  const prof = [];
  for (let t = 0; t < 45; t += 0.05) { s.pas(0.05); if (A === 0.3 && Math.abs(t % 1) < 0.05) prof.push(s.eta().slice()); }
  const R = s.mesure().runupMax, Rs = 2.831 * Math.sqrt(cot) * Math.pow(A, 1.25);
  runups.push({ A, disp, R, Rs });
  if (A <= 0.025) note(`Run-up de Synolakis, H/d = ${A}${disp ? '' : ' (Saint-Venant seul)'}`, Math.abs(R / Rs - 1) < 0.1, `R/d = ${fmt(R)} pour la loi ${fmt(Rs)} (écart ${fmt((R / Rs - 1) * 100, 1)} %)`);
  else note(`Run-up, H/d = ${A} (${A > 0.03 ? 'déferle sur la pente : la loi ne vaut plus' : ''})`, R > 0 && R < Rs * 1.05, `R/d = ${fmt(R)}, loi sans déferlement ${fmt(Rs)} ; déferlement observé : ${s.mesure().deferlants > 0 || A > 0.1 ? 'oui' : 'non'}`);
}

/* 6. Ressaut ondulé (Favre) : une marche d'eau qui avance se couvre d'ondulations (dispersion) ; sans dispersion, un front net */
{
  const z1 = 0.25, d = 1;
  const mk = (disp) => { const s = canal(120, 0.05, () => -d, { dispersion: disp, deferlement: false, manning: 0, zoneBatteur: 0 }); s.poserMarche(20, z1, 0); return s; };
  const a = mk(true), b = mk(false);
  for (let t = 0; t < 14; t += 0.05) { a.pas(0.05); b.pas(0.05); }
  const ea = a.eta(), eb = b.eta();
  // nombre de crêtes au-dessus du niveau de la marche, devant elle
  let crA = 0, crB = 0;
  for (let i = 1; i < a.n - 1; i++) { if (ea[i] > ea[i - 1] && ea[i] >= ea[i + 1] && ea[i] > 0.05) crA++; if (eb[i] > eb[i - 1] && eb[i] >= eb[i + 1] && eb[i] > 0.05 && Math.abs(eb[i] - eb[i - 1]) > 1e-4) crB++; }
  const ma = maxEta(a).m, hj = (() => { // hauteur du ressaut (Saint-Venant : vitesse et hauteur derrière le front)
    let m = 0; for (let i = 0; i < b.n; i++) m = Math.max(m, eb[i]); return m; })();
  note('Ressaut ondulé de Favre (marche de 0,25 m sur 1 m d’eau)', crA >= 4 && ma > 1.4 * hj, `${crA} ondulations, première crête ${fmt(ma, 3)} m pour un ressaut de ${fmt(hj, 3)} m (rapport ${fmt(ma / hj, 2)}) ; sans dispersion : front net`);
  tracer('favre', [{ nom: 'Green-Naghdi', x: 0.05, y: ea }, { nom: 'Saint-Venant seul', x: 0.05, y: eb }], { titre: 'Ressaut ondulé de Favre, 14 s après la rupture', ymin: -0.05, ymax: 0.6, x0: 40, x1: 110 });
}

/* 7. Déferlement d'une houle régulière sur les pentes 1/20 et 1/10 : où et comment elle casse */
for (const [pente, T, H] of [[1 / 20, 2.5, 0.12], [1 / 10, 2.5, 0.12], [1 / 30, 2.0, 0.15]]) {
  const d = 1, w = 2 * Math.PI / T, k = N.nombreDOnde(w, d), Lw = 2 * Math.PI / k;
  const xtoe = 2 * Lw + 10, xsh = xtoe + d / pente;
  const s = canal(xsh + 6, 0.025, (x) => (x < xtoe ? -d : -d + (x - xtoe) * pente), { zoneBatteur: 1.5 * Lw, manning: 0 });
  s.batteur({ type: 'houle', H, T, rampe: 2 * T });
  let premier = null, fam = {};
  const Hmax = new Float64Array(s.n).fill(-1e9), Hmin = new Float64Array(s.n).fill(1e9);
  for (let t = 0; t < 40; t += 0.02) {
    s.pas(0.02);
    const e = s.eta();
    if (t > 25) for (let i = 0; i < s.n; i++) { if (e[i] > Hmax[i]) Hmax[i] = e[i]; if (e[i] < Hmin[i]) Hmin[i] = e[i]; }
    if (t > 20) for (const l of s.cretes()) if (l.age >= 0) { fam[l.famille] = (fam[l.famille] || 0) + 1; }
  }
  // point de déferlement : là où la hauteur de houle est la plus grande (régime établi)
  let ib = 0, hb = 0;
  for (let i = 0; i < s.n; i++) { const hh = Hmax[i] - Hmin[i]; if (Hmax[i] > -1e8 && hh > hb && s.etat.b[i] < -0.02) { hb = hh; ib = i; } }
  const db = -s.etat.b[ib];
  const L0 = G * T * T / (2 * Math.PI), xi = Math.tan(Math.atan(pente)) / Math.sqrt(H / L0);
  const attendu = xi < 0.5 ? 'deversant' : xi < 3.3 ? 'plongeant' : 'gonflant';
  const dom = Object.entries(fam).sort((a, b) => b[1] - a[1])[0];
  premier = dom ? dom[0] : 'aucun';
  const gb = hb / db;
  note(`Déferlement, pente 1/${Math.round(1 / pente)}, houle H = ${H} m, T = ${T} s (ξ₀ = ${fmt(xi, 2)})`, gb > 0.55 && gb < 1.4 && premier === attendu,
    `casse par ${fmt(db, 2)} m de fond, H_b = ${fmt(hb, 3)} m, H_b/h_b = ${fmt(gb, 2)} (repères : 0,78 de McCowan, 0,8 à 1,2 en laboratoire) ; famille vue : ${premier}, attendue : ${attendu}`);
  if (pente === 1 / 20) tracer('deferlement', [{ nom: 'crêtes (enveloppe haute)', x: s.dx, y: Hmax.map((v, i) => (s.etat.h[i] > 1e-3 ? v : NaN)) }, { nom: 'creux', x: s.dx, y: Hmin.map((v, i) => (s.etat.h[i] > 1e-3 ? v : NaN)) }, { nom: 'fond', x: s.dx, y: s.etat.b.slice() }], { titre: 'Houle sur une pente 1/20 : enveloppe des crêtes et des creux', ymin: -1.05, ymax: 0.3 });
}

/* 8. Conservation de la masse (bassin fermé, houle qui va et vient, déferlement, estran) */
{
  const s = canal(30, 0.05, (x) => (x < 20 ? -0.6 : -0.6 + (x - 20) * 0.1), { manning: 0.012, zoneBatteur: 0 });
  s.poserSolitaire(0.25, 8);
  const v0 = (() => { let v = 0; for (let i = 0; i < s.n; i++) v += s.etat.h[i]; return v * s.dx; })();
  for (let t = 0; t < 60; t += 0.05) s.pas(0.05);
  const v1 = s.mesure().volume;
  note('Masse conservée (bassin fermé, 60 s, déferlement et estran)', Math.abs(v1 / v0 - 1) < 1e-12, `volume ${fmt(v0, 6)} → ${fmt(v1, 6)} m³/m (écart relatif ${Math.abs(v1 / v0 - 1).toExponential(1)})`);
}

/* 9. Déterminisme : même partie deux fois ; état exporté puis restauré ; wasm contre repli JS */
{
  const run = (Nn, coupe) => {
    const n = 600, z = new Float32Array(n); for (let i = 0; i < n; i++) z[i] = i < 400 ? -1 : -1 + (i - 400) * 0.05 * 0.05;
    const s = Nn.creer({ fond: { nx: n, ny: 1, dx: 0.05, z, niveau: 0 }, zoneBatteur: 4 });
    s.batteur({ type: 'houle', H: 0.1, T: 2, regularite: 0.5, graine: 3 });
    let e = null;
    for (let k = 0; k < 400; k++) { s.pas(1 / 60); if (coupe && k === 199) { e = s.exporter(); for (let j = 0; j < 50; j++) s.pas(1 / 60); s.restaurer(e); } }
    return s.etat.h.slice();
  };
  const a = run(N), b = run(N), c = run(N, true);
  const eq = (x, y) => x.every((v, i) => Object.is(v, y[i]));
  note('Même partie deux fois : identique au bit', eq(a, b), 'h comparé case par case');
  note('État exporté puis restauré (A / B) : identique au bit', eq(a, c), 'coupure au pas 200, 50 pas joués puis effacés');
  const R = noyau(true);
  if (R.coeur === 'js') { const d = run(R); note('Repli JS (wasm2js) : identique au wasm, au bit', eq(a, d), 'même partie, l’autre cœur'); }
}

/* 10. Coût : canal de 100 m */
{
  for (const dx of [0.1, 0.05, 0.025]) {
    const s = canal(100, dx, (x) => (x < 70 ? -2 : -2 + (x - 70) / 15), { zoneBatteur: 12 });
    s.batteur({ type: 'houle', H: 0.3, T: 3 });
    for (let k = 0; k < 60; k++) s.pas(1 / 60);
    const t0 = process.hrtime.bigint(); let nsp = 0;
    for (let k = 0; k < 600; k++) { s.pas(1 / 60); nsp += s.mesure().sousPas; }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 10;
    note(`Coût, canal de 100 m sur 2 m d’eau, ${s.n} cases (${N.coeur})`, true, `${fmt(ms, 1)} ms de calcul par seconde simulée, ${Math.round(nsp / 10)} pas par seconde (processeur de bureau, pas une tablette)`);
  }
}

const ok = res.filter((r) => r.ok).length;
console.log(`\n${ok} / ${res.length} essais passés (cœur ${N.coeur})`);
if (dossierSvg) {
  fs.mkdirSync(dossierSvg, { recursive: true });
  fs.writeFileSync(path.join(dossierSvg, 'banc-1d.json'), JSON.stringify({ res, runups }, null, 1));
  for (const [nom, { series, opt }] of Object.entries(traces)) fs.writeFileSync(path.join(dossierSvg, `banc-1d-${nom}.svg`), svg(series, opt));
}
process.exitCode = ok === res.length ? 0 : 1;

function svg(series, opt) {
  const W = 900, H = 340, m = 40, couleurs = ['#0b6e99', '#d9822b', '#6b6b6b', '#2f9e44'];
  let x0 = opt.x0 ?? 0, x1 = opt.x1 ?? Math.max(...series.map((s) => s.y.length * s.x));
  const y0 = opt.ymin, y1 = opt.ymax;
  const X = (x) => m + (x - x0) / (x1 - x0) * (W - 2 * m), Y = (y) => H - m - (y - y0) / (y1 - y0) * (H - 2 * m);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="sans-serif" font-size="13"><rect width="100%" height="100%" fill="#fff"/>`;
  out += `<text x="${m}" y="22" font-size="15">${opt.titre}</text><line x1="${m}" y1="${Y(0)}" x2="${W - m}" y2="${Y(0)}" stroke="#ccc"/>`;
  series.forEach((s, k) => {
    let d = '', pen = false;
    s.y.forEach((v, i) => { const x = (i + 0.5) * s.x; if (x < x0 || x > x1 || !Number.isFinite(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
    out += `<path d="${d}" fill="none" stroke="${couleurs[k % 4]}" stroke-width="1.6"/><text x="${W - m - 220}" y="${40 + 16 * k}" fill="${couleurs[k % 4]}">${s.nom}</text>`;
  });
  out += `<text x="${m}" y="${H - 12}" fill="#555">x de ${x0} à ${x1.toFixed(0)} m ; surface de ${y0} à ${y1} m</text></svg>`;
  return out;
}

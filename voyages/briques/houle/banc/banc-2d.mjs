// Voyages — briques/houle · bancs d'essai de la côte et de la plage 2D : node banc/banc-2d.mjs [--svg dossier]
import { charger } from './charger.mjs';
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const dossier = args.includes('--svg') ? args[args.indexOf('--svg') + 1] : null;
const C = charger('houle-wasm.js', 'houle-repli.js', 'houle-fond.js', 'houle-noyau.js');
const N = C.HOULE_NOYAU(C.HOULE_WASM, C.HOULE_REPLI), NR = C.HOULE_NOYAU(null, C.HOULE_REPLI), F = C.FOND;
const res = [];
const note = (nom, ok, d) => { res.push({ nom, ok, d }); console.log((ok ? 'PASSE ' : 'ÉCHEC ') + nom + ' — ' + d); };
const fmt = (x, k = 3) => x.toFixed(k);
const images = {};

/* 1. Repos sur un fond fait de formes prêtes (plage, barre festonnée, récif, digue émergée, bruit) */
{
  const f = F.construire({ nx: 90, ny: 120, dx: 2 }, [
    { type: 'profil', points: [[0, 3], [40, 0.5], [120, -4], [240, -12]] },
    { type: 'barre', y: 90, hauteur: 1.6, largeur: 24, ondulation: { longueur: 70, amplitude: 10 } },
    { type: 'gauss', x: 140, y: 170, rx: 15, ry: 10, hauteur: 5 },
    { type: 'digue', x1: 20, y1: 40, x2: 20, y2: 110, largeur: 6, sommet: 2.5 },
    { type: 'bruit', amplitude: 0.3, echelle: 15, graine: 4 }]);
  const s = N.creer({ fond: f });
  for (let k = 0; k < 600; k++) s.pas(0.1);
  let e = 0, v = 0; const E = s.etat;
  for (let i = 0; i < s.n; i++) if (E.h[i] > 1e-6) { e = Math.max(e, Math.abs(E.eta[i])); v = Math.max(v, Math.hypot(E.u[i], E.v[i])); }
  note('Repos sur un fond de formes prêtes (60 s, îlots et digue émergés)', e < 1e-12 && v < 1e-12, `écart ${e.toExponential(2)} m, vitesse ${v.toExponential(2)} m/s`);
}

/* une plage : profil, barres, houle ; rend la simulation après `duree` secondes, et les lames vues */
function plage(prims, houle, duree, o = {}) {
  const f = F.construire({ nx: o.nx || 110, ny: o.ny || 150, dx: o.dx || 2 }, prims);
  const s = (o.N || N).creer({ fond: f, houle });
  const vues = [];
  const t0 = process.hrtime.bigint(); let pas = 0;
  for (let t = 0; t < duree; t += 0.1) { pas += s.pas(0.1); if (t > duree * 0.5 && Math.round(t * 10) % 5 === 0) vues.push({ t, l: s.cretes() }); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { s, f, vues, ms, pas };
}

/* 2. Plage à barre (Landes) : la houle casse sur la barre, l'écume reste au déferlement */
{
  const prims = [{ type: 'profil', points: [[0, 2.5], [30, 0], [100, -2.5], [300, -9]] }, { type: 'barre', y: 110, hauteur: 1.5, largeur: 30, ondulation: { longueur: 120, amplitude: 12 } }];
  const r = plage(prims, { Hs: 1.6, Tp: 10, dir: 0, regularite: 0.8 }, 90);
  const E = r.s.etat; let ecumeSec = 0, ecumeTot = 0;
  for (let i = 0; i < r.s.n; i++) { ecumeTot += E.ecume[i]; if (E.h[i] < 0.05) ecumeSec += E.ecume[i]; }
  const def = r.vues.flatMap((v) => v.l.filter((l) => l.age >= 0));
  const surBarre = def.filter((l) => { const y = l.points.reduce((a, p) => a + p.y, 0) / l.points.length; return y > 90 && y < 135; }).length;
  const auBord = def.filter((l) => { const y = l.points.reduce((a, p) => a + p.y, 0) / l.points.length; return y < 70; }).length;
  const fam = {}; def.forEach((l) => { fam[l.famille] = (fam[l.famille] || 0) + 1; });
  note('Plage à barre : la houle casse sur la barre, puis au bord (LAMES)', surBarre > 0 && auBord > 0, `${def.length} relevés de lames cassées en 45 s : ${surBarre} sur la barre (y 90 à 135 m), ${auBord} près du bord ; familles ${JSON.stringify(fam)}`);
  note('Plage à barre : l’écume ne colle pas au rivage', ecumeSec < 0.2 * ecumeTot + 1, `écume sur le sable presque sec ${fmt(ecumeSec, 1)} sur ${fmt(ecumeTot, 1)}`);
  images.landes = { s: r.s };
  note(`Coût, plage de ${r.s.nx} × ${r.s.ny} cases de ${r.s.dx} m (${N.coeur})`, true, `${fmt(r.ms / 90, 1)} ms de calcul par seconde simulée, ${Math.round(r.pas / 90)} pas par seconde (processeur de bureau)`);
}

/* 3. Barre oblique (Mundaka) : le point de déferlement court le long de la crête */
{
  const prims = [{ type: 'profil', points: [[0, 2], [40, -1], [300, -10]] }, { type: 'barre', y: 120, angle: 18, hauteur: 2.6, largeur: 34 }];
  const r = plage(prims, { Hs: 1.6, Tp: 12, dir: 0, regularite: 1 }, 100);
  // lames qui cassent sur la barre (pas le bord de plage), à l'écart des côtés
  const surBarre = (l) => { const y = l.points.reduce((a, p) => a + p.y, 0) / l.points.length, x = l.points.reduce((a, p) => a + p.x, 0) / l.points.length; return y > 85 && y < 170 && x > 30 && x < 190; };
  const peels = r.vues.flatMap((v) => v.l.filter((l) => l.age >= 0 && l.points[0].peel !== 0 && surBarre(l)).map((l) => l.points[0].peel));
  const med = peels.map(Math.abs).sort((a, b) => a - b)[Math.floor(peels.length / 2)] || 0;
  const c = Math.sqrt(9.81 * 2.5), attendu = c / Math.tan((18 * Math.PI) / 180);
  note('Barre oblique de 18° : le déferlement court le long de la crête (peel)', peels.length > 3 && med > 0.3 * attendu && med < 3 * attendu,
    `${peels.length} relevés sur la barre, vitesse médiane ${fmt(med, 1)} m/s ; ordre attendu c / tan 18° ≈ ${fmt(attendu, 1)} m/s`);
  images.mundaka = { s: r.s };
}

/* 4. Déterminisme et repli JS (2D) */
{
  const prims = [{ type: 'profil', points: [[0, 2], [30, 0], [120, -6]] }];
  const run = (Nn) => { const f = F.construire({ nx: 40, ny: 60, dx: 2 }, prims); const s = Nn.creer({ fond: f, houle: { Hs: 1, Tp: 8, regularite: 0.5, graine: 2 } }); for (let k = 0; k < 150; k++) s.pas(1 / 15); return s.etat.h.slice(); };
  const a = run(N), b = run(N), c = run(NR);
  note('2D : même partie deux fois, identique au bit', a.every((v, i) => Object.is(v, b[i])), '');
  note('2D : repli JS identique au wasm, au bit', NR.coeur === 'js' && a.every((v, i) => Object.is(v, c[i])), `cœur du repli : ${NR.coeur}`);
}

const ok = res.filter((r) => r.ok).length;
console.log(`\n${ok} / ${res.length} essais passés`);
if (dossier) {
  // cartes : surface (bleu), écume (blanc), déferlement (orange), sable sec
  for (const [nom, { s }] of Object.entries(images)) {
    const E = s.etat, W = s.nx, H = s.ny, sc = 4;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * sc}" height="${H * sc}">`;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, y = (H - 1 - j) * sc;
      let col;
      if (E.h[k] < 1e-3) col = '#d8c79f';
      else { const e = E.eta[k] - s.niveau, f = E.ecume[k], d = E.deferle[k]; const bl = Math.max(0, Math.min(255, 120 + e * 90)); const r = Math.round(30 + 225 * f), gr = Math.round(90 + 50 * (bl / 255) + 115 * f), b = Math.round(bl * 0.6 + 100 + 55 * f); col = d > 0.25 ? '#ff9933' : `rgb(${Math.min(255, r)},${Math.min(255, gr)},${Math.min(255, b)})`; }
      svg += `<rect x="${i * sc}" y="${y}" width="${sc}" height="${sc}" fill="${col}"/>`;
    }
    for (const l of s.cretes()) svg += `<polyline fill="none" stroke="${l.age >= 0 ? '#c0392b' : '#fff'}" stroke-width="2" points="${l.points.map((p) => `${(p.x / s.dx) * sc},${(H - p.y / s.dx) * sc}`).join(' ')}"/>`;
    fs.writeFileSync(path.join(dossier, `banc-2d-${nom}.svg`), svg + '</svg>');
  }
}
process.exitCode = ok === res.length ? 0 : 1;

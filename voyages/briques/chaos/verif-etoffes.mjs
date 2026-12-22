/* Le Tisserand du chaos · contrôle du bassin : le calcul de la carte graphique contre une référence directe en JavaScript
   (mêmes équations, mêmes conventions, arrondi en 32 bits), l'aller-retour de l'état, et la vie des huit régimes.
   node voyages/briques/chaos/verif-etoffes.mjs */
import { createRequire } from 'node:module';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await p.goto('file://' + path.join(ICI, 'banc-tailleur.html'));
await p.waitForFunction(() => window.__ch);
const r = await p.evaluate(() => {
  const CH = window.CH, gl = document.createElement('canvas').getContext('webgl2');
  const L = 64, H = 48, F = Math.fround, M = CH.grayscott.creer(gl, { l: L, h: H, loi: { f: 0.0367, k: 0.0649 } });
  M.semer({ graine: 3, taches: 300 });
  let a = M.lire(), n = new Float32Array(a.length);
  const { f, k, Du, Dv } = M.loi, mod = (x, m) => (x + m) % m;
  const PAS = 200;
  for (let t = 0; t < PAS; t++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = 2 * (y * L + x), lap = [0, 1].map((c) => {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) s += (dx && dy ? 0.05 : 0.2) * a[2 * (mod(y + dy, H) * L + mod(x + dx, L)) + c];
        return F(s - a[i + c]);
      });
      const u = a[i], v = a[i + 1], uvv = F(u * v * v);
      n[i] = u + (Du * lap[0] - uvv + F(f) * (1 - u));
      n[i + 1] = v + (Dv * lap[1] + uvv - F(F(f) + F(k)) * v);
    }
    const x = a; a = n; n = x;
  }
  M.pas(PAS);
  const g = M.lire(); let ecart = 0, hors = 0;
  for (let i = 0; i < g.length; i++) { ecart = Math.max(ecart, Math.abs(g[i] - a[i])); if (!(g[i] > -0.01 && g[i] < 1.01)) hors++; }
  const e = JSON.parse(JSON.stringify(M.etat())); M.pas(50); const s1 = M.lire(); M.restaurer(e); M.pas(50); const s2 = M.lire();
  const memes = s1.every((x, i) => x === s2[i]);
  /* les huit régimes restent vivants : des motifs (écart type de v) après leur préchauffage */
  const inst = window.__ch.instance, vie = {};
  for (const reg of CH.regimes) {
    inst.appliquer(reg.id); inst.finir(); inst.avancer(600);
    const uv = inst.moteur.lire(); let s = 0, s2b = 0, fin = true; const nb = uv.length / 2;
    for (let i = 1; i < uv.length; i += 2) { s += uv[i]; s2b += uv[i] * uv[i]; if (!Number.isFinite(uv[i])) fin = false; }
    vie[reg.id] = fin ? Math.sqrt(Math.max(0, s2b / nb - (s / nb) ** 2)) : NaN;
  }
  return { ecart, hors, memes, vie, pas: PAS };
});
let echecs = 0; const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
dire(r.ecart < 1e-4, 'carte graphique contre référence, ' + r.pas + ' pas en 64 × 48 : écart maximal ' + r.ecart.toExponential(2));
dire(r.hors === 0, 'u et v restent entre 0 et 1 sans écrêtage');
dire(r.memes, 'état rendu puis restauré : même suite au bit près');
for (const [k, v] of Object.entries(r.vie)) dire(v > 0.03, 'régime ' + k + ' vivant (écart type de v ' + v.toFixed(3) + ')');
dire(!erreurs.length, 'aucune erreur ' + erreurs.slice(0, 3).join(' | '));
/* les autres bancs : Turing, les traversées, le couplage, la sonde */
const q = await b.newPage({ viewport: { width: 390, height: 844 } });
q.on('pageerror', (e) => erreurs.push(e.message)); q.on('console', (m) => { if (m.type() === 'error' || /Feedback loop|INVALID/.test(m.text())) erreurs.push(m.text()); });
await q.goto('file://' + path.join(ICI, 'index.html#tailleur'));
await q.waitForFunction(() => window.__ch, null, { timeout: 90000 });
const s = await q.evaluate(() => {
  const CH = window.CH, c = window.__ch, r = {};
  let i = c.instance; i.pause(true); i.finir();
  /* la sonde annonce le pas suivant d'une cellule : même calcul que ci-dessus, comparé à la carte graphique */
  const m = i.moteur, x = 37, y = 91, cel = m.cellule(x, y), lap = [0, 0];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) { const v = m.cellule(x + dx, y + dy), p = dx && dy ? 0.05 : 0.2; lap[0] += p * v[0]; lap[1] += p * v[1]; }
  lap[0] -= cel[0]; lap[1] -= cel[1];
  const [f, k] = m.loiEn(x, y), uvv = cel[0] * cel[1] * cel[1];
  const prevu = [cel[0] + m.loi.Du * lap[0] - uvv + f * (1 - cel[0]), cel[1] + m.loi.Dv * lap[1] + uvv - (f + k) * cel[1]];
  m.pas(1); const vu = m.cellule(x, y); r.zones = Math.max(Math.abs(vu[0] - prevu[0]), Math.abs(vu[1] - prevu[1]));
  c.ouvrir('turing'); i = c.instance; i.pause(true); i.avancer(3000);
  r.turing = [...document.querySelectorAll('.ch-turing span')].map((e) => parseFloat(e.textContent.split(':')[1].replace(',', '.')));
  r.seuil = CH.schnakenberg.seuil();
  c.ouvrir('traversees'); i = c.instance; i.pause(true);
  const fe = i._.f(), S = CH.systemes.lorenz, p = S.defauts(), e = S.depart.slice(), a = CH.noyau.monde(S, e), st = [0, 0];
  let n = 0, pire = 0;
  for (let k2 = 0; k2 < 40000; k2++) {
    const avant = a.slice(), ea = e.slice(); S.pas(e, S.dt, p); CH.noyau.monde(S, e, a);
    if (!fe.traverse(avant, a, st)) continue;
    n++;
    /* référence : la même traversée retrouvée par dichotomie avec des pas de plus en plus courts */
    let lo = 0, hi = S.dt;
    for (let j = 0; j < 30; j++) { const mi = (lo + hi) / 2, t = ea.slice(); S.pas(t, mi, p); const w = CH.noyau.monde(S, t); const d = (w[0] - fe.c[0]) * fe.n[0] + (w[1] - fe.c[1]) * fe.n[1] + (w[2] - fe.c[2]) * fe.n[2]; if (fe.sens > 0 ? d < 0 : d > 0) lo = mi; else hi = mi; }
    const t = ea.slice(); S.pas(t, lo, p); const w = CH.noyau.monde(S, t), pt = fe.point(st[0], st[1]);
    pire = Math.max(pire, Math.hypot(w[0] - pt[0], w[1] - pt[1], w[2] - pt[2]));
  }
  r.sections = { n, pire, total: i._.total };
  c.ouvrir('couplage'); i = c.instance; i.pause(true);
  const jouer = (injecter) => { i.regler('injecter', injecter); i.recommencer(); i.avancer(120); return { m: i._.M.lire(), j: i._.J.lire(), n: i._.passages }; };
  const u = jouer(true), v = jouer(true), w = jouer(false);
  r.couplage = { memes: u.m.every((x2, k2) => x2 === v.m[k2]) && u.n === v.n, agit: u.m.some((x2, k2) => x2 !== u.j[k2]), coupe: w.m.every((x2, k2) => x2 === w.j[k2]), n: u.n };
  i.regler('injecter', true); i.regler('retro', true); i.recommencer(); i.avancer(400);
  r.retro = i._.coefficient();
  return r;
});
dire(s.zones < 2e-6, 'règles variables : le calcul à la main d’une cellule redonne le pas de la carte graphique (' + s.zones.toExponential(1) + ')');
dire(s.turing[0] > 0.3 && s.turing[1] < 0.005, 'Turing : la première cuve se couvre (' + s.turing[0] + '), la seconde reste unie (' + s.turing[1] + '), seuil Dv/Du ' + s.seuil.toFixed(2));
dire(s.sections.n > 20 && s.sections.pire < 1e-3, 'traversées : ' + s.sections.n + ' passages, écart au point exact ' + s.sections.pire.toExponential(1) + ' (rayon de l’attracteur = 1)');
dire(s.couplage.memes, 'couplage : deux départs identiques, même champ et mêmes passages (' + s.couplage.n + ')');
dire(s.couplage.agit, 'couplage : avec les gouttes, l’étoffe diffère de sa jumelle');
dire(s.couplage.coupe, 'couplage coupé : l’étoffe reste identique à la jumelle');
dire(s.retro >= 24 && s.retro <= 32 && s.retro !== 28, 'rétroaction bornée : ρ = ' + s.retro.toFixed(3));
dire(!erreurs.length, 'aucune erreur sur les autres bancs ' + erreurs.slice(0, 3).join(' | ').slice(0, 500));
await b.close(); process.exit(echecs ? 1 : 0);

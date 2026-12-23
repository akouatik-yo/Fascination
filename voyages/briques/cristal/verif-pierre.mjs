/* Le Cristal · vérification de la pierre : node verif-pierre.mjs [croissance|page]
   croissance (sans navigateur) : angles du quartz, reproductibilité, pas de cristal qui en traverse un autre, coupes qui se correspondent.
   page : ouverture, moitiés, retour exact après une autre coupe, état, rotation, veille, perte de contexte, photo, pixels sains. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname), req = createRequire(import.meta.url); let bon = 0, mauvais = 0;
const ok = (v, t) => { v ? bon++ : mauvais++; console.log((v ? '  ok  ' : 'ÉCHEC ') + t); }, veut = (x) => !process.argv[2] || process.argv[2] === x;
if (veut('croissance')) {
  globalThis.CR = {}; req(ICI + '/cr-pierre-croissance.js'); const P = CR.pierreCroissance;
  const n = P.NORMALES, angle = (a, b) => Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180 / Math.PI;
  ok(Math.abs(angle(n[6], n[8]) - 85.75) < 0.1 && Math.abs(angle(n[0], n[6]) - 38.21) < 0.1, `angles du quartz : r∧r ${angle(n[6], n[8]).toFixed(2)}° (85,75), m∧r ${angle(n[0], n[6]).toFixed(2)}° (38,21)`);
  const t = Date.now(), A = P.pousser({ graine: 7 }), ms = Date.now() - t, B = P.pousser({ graine: 7 }), cle = (G) => JSON.stringify(G.cristaux.map((c) => [c.id, c.p, c.d, c.tau, c.hb]));
  ok(cle(A) === cle(B), `même graine, même géode au bit près (${A.cristaux.length} cristaux gardés sur ${A.germes} germes, petits compris, ${ms} ms)`);
  /* pointe libre : dehors de tous les autres ; pointe arrêtée : posée contre un voisin, pas ressortie derrière lui */
  let ressort = 0, libres = 0; for (const g of A.cristaux) { const w = P.tourner(g.q, g.pointe), x = [0, 1, 2].map((k) => g.p[k] + w[k] * 0.995), dans = g.genre === 2 ? [] : A.cristaux.filter((h) => h !== g && h.genre < 2 && P.arrivee(h, x) < h.t0 + h.tau - 1e-6), arrete = g.t0 + g.tau < A.duree - 1e-6; if (!arrete) { libres++; if (dans.length) ressort++; } }
  ok(ressort / libres < 0.01, `aucune pointe libre dans un voisin (${ressort} sur ${libres})`);
  const penche = (L) => L.reduce((s, g) => { const a = P.tourner(g.q, [0, 0, 1]), R = Math.hypot(...g.p); return s + Math.acos(Math.min(1, -(a[0] * g.p[0] + a[1] * g.p[1] + a[2] * g.p[2]) / R)); }, 0) / L.length * 180 / Math.PI;
  const lib = A.cristaux.filter((g) => g.genre < 2 && g.t0 + g.tau >= A.duree - 1e-6), arr = A.cristaux.filter((g) => g.genre < 2 && g.t0 + g.tau < A.duree - 1e-6);
  ok(penche(lib) < penche(arr) - 5, `les germes couchés sont étouffés : inclinaison moyenne ${penche(lib).toFixed(0)}° chez les libres, ${penche(arr).toFixed(0)}° chez les arrêtés`);
  const r = P.pousser({ graine: 7, retires: [lib[0].id] }), ids = new Set(r.cristaux.map((c) => c.id)); let pareils = 0; const gr = A.cristaux.filter((c) => c.genre < 2); for (const c of gr) { const d = r.cristaux.find((x) => x.id === c.id); if (d && Math.abs(d.tau - c.tau) < 1e-9) pareils++; }
  ok(!ids.has(lib[0].id) && pareils > gr.length * 0.97 && pareils < gr.length, `un germe retiré ne change que son voisinage (${gr.length - pareils} cristaux touchés)`);
}
if (veut('page')) {
  let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 260, height: 420 }, hasTouch: true }), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text()) && err.push(m.text().slice(0, 300)));
  await p.goto('file://' + ICI + '/banc-pierre.html?gel'); await p.waitForFunction('window.__cr'); await p.evaluate(() => __cr.instance._.pret());
  await p.evaluate(() => { window.vue = async (n) => { await __cr.instance._.rendre(n || 0); const d = __cr.instance._.M.lire(), o = new Float32Array(d.length / 4); let mal = 0; for (let i = 0; i < o.length; i++) { o[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]; if (!(o[i] > 0)) mal++; } return { o, mal, m: o.reduce((a, x) => a + x, 0) / o.length }; }; window.ecart = (a, c) => a.reduce((s, x, i) => s + Math.abs(x - c[i]), 0) / a.length; window.mettre = (e) => { __cr.instance.restaurer(e); __cr.instance._.montrer(__cr.instance._.E.vue); }; });
  let r = await p.evaluate(async () => { const S = {}; for (const v of ['caillou', 'ouverte', 'pres', 'dedans']) { mettre({ vue: v }); const a = await vue(0), c = await vue(3); S[v] = [a.mal + c.mal, a.m, c.m]; } return S; });
  ok(Object.values(r).every((x) => x[0] === 0 && x[1] > 0.02), 'quatre vues, vives et posées : aucun pixel nul ni NaN ' + JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, x.map((y) => +y.toFixed(3))]))));
  ok(Object.values(r).every((x) => Math.abs(x[1] - x[2]) / x[1] < 0.25), 'pas de saut de lumière quand la vue se pose');
  r = await p.evaluate(async () => { mettre({ vue: 'ouverte', angle: 0.16 }); const a = (await vue(0)).o; mettre({ angle: 1.1, decal: 0.12 }); const c = (await vue(0)).o; mettre({ vue: 'caillou' }); await vue(0); mettre({ vue: 'ouverte', angle: 0.16, decal: 0 }); await vue(0); const d = (await vue(0)).o; return [ecart(a, c), ecart(a, d)]; });
  ok(r[1] < 0.004 && r[0] > r[1] * 10, `refermer, rouvrir ailleurs, revenir : mêmes cristaux (autre coupe ${r[0].toFixed(3)}, retour ${r[1].toFixed(4)})`);
  r = await p.evaluate(async () => { const M = __cr.instance._.M, C = M.C, t = __cr.instance._.moities(1).L; const N = t[0].coupe, Z = t[1].coupe; return [N.every((v, i) => Math.abs(v + Z[i]) < 1e-6), t[0].miroir * t[1].miroir]; });
  ok(r[0] && r[1] === -1, 'les deux moitiés partagent le même plan, en miroir');
  r = await p.evaluate(async () => { const I = __cr.instance; mettre({ vue: 'ouverte', matiere: 'citrine', temps: 0.6, angle: 0.4 }); const e = JSON.parse(JSON.stringify(I.etat())), a = (await vue(0)).o; mettre({ vue: 'dedans', matiere: 'amethyste', temps: 1, angle: null }); await vue(0); mettre(e); await vue(0); return [ecart(a, (await vue(0)).o), JSON.stringify(I.etat()) === JSON.stringify(e)]; });
  ok(r[1] && r[0] < 0.004, 'état : aller-retour exact (écart d’image ' + r[0].toFixed(4) + ')');
  await p.setViewportSize({ width: 420, height: 260 }); r = await p.evaluate(async () => { __cr.geler(false); await new Promise((o) => setTimeout(o, 900)); __cr.geler(true); const c = document.querySelector('canvas'); return [c.width / c.height, (await vue(0)).m]; }); ok(Math.abs(r[0] - 420 / 260) < 0.02 && r[1] > 0.02, 'écran tourné : bonne taille, image présente');
  r = await p.evaluate(async () => { const C = __cr.instance._.M.C; C.forcerPerte(); await new Promise((o) => setTimeout(o, 300)); C.forcerRetour(); for (let i = 0; i < 100 && (C.perdu || __cr.instance._.M.perdu); i++) await new Promise((o) => setTimeout(o, 200)); await __cr.instance._.pret(); const v = await vue(0); return [v.m, v.mal]; }); ok(r[0] > 0.02 && r[1] === 0, 'perte de contexte : l’image revient ' + JSON.stringify(r));
  r = await p.evaluate(async () => { const c = await __cr.instance.photo(520); const d = document.querySelector('canvas'); return [c.width, c.height, d.width]; }); ok(r[0] === 520, 'photo ' + r[0] + ' × ' + r[1]);
  ok(!err.length, 'aucune erreur ' + err.slice(0, 2).join(' | ')); await b.close();
}
console.log(`${bon} bons, ${mauvais} échecs`); process.exit(mauvais ? 1 : 0);

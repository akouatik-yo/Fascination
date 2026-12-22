/* Vérification du mélange réversible : node voyages/briques/sirop/verif-taylor.mjs
   Compare le moteur (GPU) à une référence directe en double précision, et mesure retour, diffusion, dérangement, états. */
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const RAC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => fs.readFile(path.join(RAC, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(q.url)] || 'application/octet-stream' }); r.end(d); }));
await new Promise((r) => srv.listen(0, r));
const nav = await pw.chromium.launch(), p = await nav.newPage({ viewport: { width: 390, height: 700 } }); let erreurs = 0;
p.on('pageerror', (e) => { erreurs++; console.log('ERREUR', e.message); }); p.on('console', (m) => { if (m.type() === 'error' || /nuanceur|lien/.test(m.text())) { erreurs++; console.log(m.text().slice(0, 600)); } });
await p.goto('http://localhost:' + srv.address().port + '/sirop/banc-lettre.html'); await p.waitForFunction('window.__si && __si.instance');
const R = await p.evaluate(async () => {
  const I = __si.instance, X = I.essai, res = {}, TAU = Math.PI * 2; I.pause(true);
  const F = 400, grille = () => { const c = I.champ({ largeur: F }); return c.c; };
  const ecart = (a, b) => { let n = 0, d = 0, mx = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); n += e; d += Math.abs(a[i]); mx = Math.max(mx, e); } return { relatif: n / d, max: mx }; };
  const somme = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
  I.appliquer('souviens'); const g0 = grille();
  /* 1. quatre tours, puis quatre tours à l'envers, par petits pas */
  for (let i = 1; i <= 200; i++) X.aller(-TAU * 4 * i / 200); const g4 = grille(); for (let i = 199; i >= 0; i--) X.aller(-TAU * 4 * i / 200);
  res.retour = ecart(g0, grille()); res.melange = ecart(g0, g4); res.masse4 = somme(g4) / somme(g0);
  /* 2. disques d'encre comparés à la formule exacte, à une rotation fractionnaire, suréchantillonnée */
  const w = SI.taylor.w, D = [[0.0, 0.7, 0.10, 0], [0.55, -0.25, 0.08, 1], [-0.62, -0.42, 0.09, 3]];
  I.moteur.charge = 0; I.appliquer('vide'); for (const d of D) I.moteur.goutte(d[0], d[1], d[2], d[3], 1);
  for (const tours of [0, 0.37, 1.25, 4]) {
    X.aller(-tours * TAU); const g = grille(); let num = 0, den = 0, me = 0, mr = 0; const NS = 6;
    for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
      const v = [0, 0, 0]; for (let a = 0; a < NS; a++) for (let b = 0; b < NS; b++) {
        const x = (i + (a + 0.5) / NS) / F * 2 - 1, y = 1 - (j + (b + 0.5) / NS) / F * 2, r = Math.hypot(x, y); if (r < 0.4 || r > 1) continue;
        const t = Math.atan2(y, x) + tours * TAU * w(r), px = r * Math.cos(t), py = r * Math.sin(t);
        D.forEach((d, k) => { const qx = px - d[0], qy = py - d[1], an = Math.atan2(qy, qx), q = Math.hypot(qx, qy) / (d[2] * (1 + 0.03 * Math.sin(an * 3 + d[0] * 40) + 0.018 * Math.sin(an * 5 + d[1] * 60))); if (q < 1.02) { const s = Math.min(1, Math.max(0, (q - 0.9) / 0.12)); v[k] += (1 - s * s * (3 - 2 * s)) * (0.52 + 0.62 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.34 * Math.min(q, 1) ** 6) / NS / NS; } });
      }
      D.forEach((d, k) => { const m = g[(j * F + i) * 5 + d[3]]; num += Math.abs(m - v[k]); den += v[k]; me += m; mr += v[k]; });
    }
    res['exact_' + tours] = { relatif: num / den, masse: me / mr };
  }
  /* 3. diffusion à l'arrêt : la variance d'une goutte grandit de 2 D t dans chaque sens */
  const varr = (g, k) => { let s = 0, x = 0, y = 0, xx = 0, yy = 0; for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { const v = g[(j * F + i) * 5 + k], a = (i + 0.5) / F * 2 - 1, b = 1 - (j + 0.5) / F * 2; s += v; x += v * a; y += v * b; xx += v * a * a; yy += v * b * b; } x /= s; y /= s; return { s, x: xx / s - x * x, y: yy / s - y * y }; };
  const M = I.moteur; I.appliquer('vide'); M.goutte(0, 0.7, 0.05, 1, 1); X.aller(0); const v0 = varr(grille(), 1); M.D = 4e-6; for (let i = 0; i < 400; i++) M.diffuser(0.1, M.phi); M.cuire(); const v1 = varr(grille(), 1);
  res.diffusion = { attendu: 2 * 4e-6 * 40, x: v1.x - v0.x, y: v1.y - v0.y, masse: v1.s / v0.s };
  /* 4. diffusion sous cisaillement : aller et retour, comparée à une marche au hasard de 60 000 grains */
  I.appliquer('vide'); M.goutte(0, 0.7, 0.05, 1, 1); M.phi = 0; const D2 = 4e-7, T = 40, n = 400; M.D = D2;
  const ph = (t) => -TAU * 2 * (t < T / 2 ? t / (T / 2) : 2 - t / (T / 2)); for (let i = 0; i < n; i++) { M.phi = ph((i + 1) * T / n); M.diffuser(T / n, ph(i * T / n)); } M.cuire(); M.phi = 0; const v2 = varr(grille(), 1); M.D = 0;
  const A = SI.noyau.alea(5), gau = () => Math.sqrt(-2 * Math.log(1 - A())) * Math.cos(TAU * A()); let sx = 0, sy = 0, sxx = 0, syy = 0; const NG = 60000, nt = 100;
  for (let k = 0; k < NG; k++) { let x = 0, y = 0.7; for (let i = 0; i < nt; i++) { const e = Math.sqrt(2 * D2 * T / nt); x += e * gau(); y += e * gau(); const r = Math.hypot(x, y), t = Math.atan2(y, x) + (ph((i + 1) * T / nt) - ph(i * T / nt)) * w(r); x = r * Math.cos(t); y = r * Math.sin(t); } sx += x; sy += y; sxx += x * x; syy += y * y; }
  sx /= NG; sy /= NG; res.cisaille = { x: v2.x - v0.x, y: v2.y - v0.y, grains_x: sxx / NG - sx * sx, grains_y: syy / NG - sy * sy, masse: v2.s / v0.s };
  /* 5. dérangement après deux tours, puis retour : un défaut reste, le reste est intact */
  I.appliquer('souviens'); X.aller(-TAU * 2); M.deranger(0.5, 0.4, 0.04, 0.02, 0.14); X.aller(0); res.derange = ecart(g0, grille());
  /* 6. encre posée après trois tours : nette sur place, et l'état rouvert est le même */
  I.appliquer('souviens'); X.aller(-TAU * 3); I.jouer({ type: 'goutte', x: 0.2, y: 0.5, encre: 4, taille: 0.5 }); const a = grille(), e = JSON.parse(JSON.stringify(I.etat())); I.appliquer('vide'); I.restaurer(e); res.etat = Object.assign(ecart(a, grille()), { octets: JSON.stringify(e).length }); res.couches = M.compte();
  /* 7. diffusion et dérangement survivent à l'enregistrement et à « annuler » ; le retour est jugé sur la matière */
  const ret = []; __si.ctx.emettre = (t, d) => { if (t === 'retour') ret.push(d.qualite); };
  M.charge = 1; const K = I.cuves[0].K, tourner = (n, s) => { for (let i = 1; i <= n; i++) { X.aller(-TAU * s(i / n)); I.image(0, 0.033); } };
  I.pause(false); I.appliquer('souviens'); tourner(20, (x) => x); tourner(20, (x) => 1 - x); I.pause(true); res.retourNet = ret.pop();
  I.appliquer('souviens'); M.D = 6e-6; for (let i = 0; i < 40; i++) { const av = M.phi; M.phi = -TAU * i / 40; K.avancer(0.25, av); } K.agir(['d', M.phi, 0.5, 0.4, 0.04, 0.02, 0.14], true); for (let i = 40; i >= 0; i--) { const av = M.phi; M.phi = -TAU * i / 40; K.avancer(0.25, av); } M.D = 0;
  const b = grille(), e2 = JSON.parse(JSON.stringify(I.etat())); X.aller(-TAU); I.pause(false); X.aller(-9); I.image(0, 0.01); X.aller(0); I.image(0, 0.01); I.pause(true); res.retourAbime = ret.pop();
  I.appliquer('vide'); I.restaurer(e2); res.etatDiffus = Object.assign(ecart(b, grille()), { octets: JSON.stringify(e2).length, lignes: e2.cuves[0].journal.length });
  I.annuler(); const c2 = grille(); res.annule = { contreAvant: ecart(b, c2).relatif, contreDepart: ecart(g0, c2).relatif };      // le dérangement part, la diffusion reste
  /* 8. le journal reste borné */
  for (let i = 0; i < 6200; i++) K.journal.push(Object.assign(['s', 0, i * 1e-4, 0.7, (i + 1) * 1e-4, 0.7, 0.01, 0.01, 1, 0.1], i % 100 ? {} : { debut: true })); K.agir(['g', 0, 0, 0.7, 0.02, 1, 1], true); res.journal = K.journal.length;
  return res;
});
console.log(JSON.stringify(R, (k, v) => (typeof v === 'number' ? +v.toPrecision(4) : v), 1)); console.log('erreurs', erreurs);
await nav.close(); srv.close();
const ok = R.retour.relatif < 1e-6 && R.exact_4.relatif < 0.12 && R.exact_0.relatif < 0.05 && Math.abs(R.diffusion.x / R.diffusion.attendu - 1) < 0.1 && R.derange.relatif > 0.005 && R.etat.relatif < 0.01 && R.etatDiffus.relatif < 0.02 && R.annule.contreDepart > 0.02 && R.retourNet > 0.99 && R.retourAbime < 0.97 && R.journal < 5200 && !erreurs;
console.log(ok ? 'BON' : 'À REVOIR'); process.exit(ok ? 0 : 1);

/* Contrôle du solveur des quatre cuves : node verif-fluide.mjs  (Playwright ; deux minutes en rendu logiciel)
   1 divergence · 2 solide étanche · 3 encre conservée (cuve fermée) · 4 allée alternée et fréquence (Strouhal) · 5 eau calme
   10 (node verif-fluide.mjs etats) chaque cuve rouverte sur une instance neuve, écran droit puis tourné ; eau vivante ensuite
   6 poids nul = immobile, poids positif descend, négatif monte · 7 état rendu · 8 frontières (Kelvin-Helmholtz, Rayleigh-Taylor) stables et instables · 9 matière qui tourne en rond revient à sa place */
import { createRequire } from 'node:module'; import path from 'node:path'; import { execSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname), b = await pw.chromium.launch(); let rate = 0;
const dit = (ok, nom, v) => { if (!ok) rate++; console.log((ok ? 'OK    ' : 'RATÉ  ') + nom + ' : ' + v); };
async function page(banc, w, h) { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); p.on('pageerror', (e) => dit(false, 'erreur de page', e.message)); await p.goto('file://' + ICI + '/banc-' + banc + '.html'); await p.waitForFunction(() => window.__si); return p; }

/* rouvrir un état comme le fait le livre : sur une instance neuve (page rechargée), dans les quatre cuves.
   Encre : 5 % au plus. Vitesse : 3 %, sauf les champignons (8 %) dont les mouvements fins sont gardés à demi-finesse. */
async function etats() {
  for (const [banc, w, h] of [['sillage', 390, 844], ['rivieres', 844, 390], ['champignons', 390, 844], ['aquarium', 390, 700]]) {
    const p = await page(banc, w, h);
    const a = await p.evaluate(async () => {
      const I = __si.instance; I.image(0, 0.001); I.preparer(); const Q = I._; for (let i = 0; i < Math.round(3 / Q.pas); i++) { Q.un(Q.pas); if (i % 30 === 0) { Q.F.sonde(1, 1); await new Promise((r) => setTimeout(r)); } }
      const t = performance.now(), e = JSON.stringify(I.etat()), F = Q.F; window.__ref = null;
      return { e, ms: performance.now() - t, n: F.n, m: F.m, enc: Array.from(F.garderEncre(F.wE).A), vit: Array.from(F.lireVitesse()) };
    });
    await p.close();
    for (const [nom, W, H] of banc === 'champignons' || banc === 'aquarium' ? [['rouverte', w, h], ['rouverte, écran tourné', h, w]] : [['rouverte', w, h]]) {
      const q = await page(banc, W, H);
      const r = await q.evaluate(async ([e, enc, vit]) => {
        const I = __si.instance; I.image(0, 0.001); I.restaurer(JSON.parse(e)); const Q = I._, F = Q.F, A = F.garderEncre(F.wE).A, V = F.lireVitesse();
        let d = 0, s = 0, dv = 0, sv = 0; if (A.length === enc.length) for (let i = 0; i < enc.length; i++) { d += Math.abs(A[i] - enc[i]); s += Math.abs(enc[i]); } else d = s = 1;
        if (V.length === vit.length) for (let i = 0; i < vit.length; i++) { dv += Math.abs(V[i] - vit[i]); sv += Math.abs(vit[i]); } else dv = sv = 1;
        /* eau vivante : deux secondes de plus, les vitesses restent finies, bornées, sans divergence, et quelque chose bouge */
        for (let i = 0; i < Math.round(2 / Q.pas); i++) { Q.un(Q.pas); if (i % 30 === 0) { F.sonde(1, 1); await new Promise((r) => setTimeout(r)); } }
        const res = F.residu(), U = F.lireVitesse(); let t = 0; for (let i = 0; i < U.length; i += 4) t += Math.abs(U[i + 1]);
        return { n: F.n, m: F.m, encre: d / s, vit: dv / Math.max(sv, 1e-9), vmax: res.vmax, div: res.max, travers: t / (U.length / 4), U: F.entree || 0 };
      }, [a.e, a.enc, a.vit]);
      dit(a.e.length / 1024 < 700 && r.encre < 0.05 && r.vit < (banc === 'champignons' ? 0.08 : 0.03), banc + ' ' + nom + ' (taille, écart encre, écart vitesse)', (a.e.length / 1024).toFixed(0) + ' Ko, ' + (r.encre * 100).toFixed(1) + ' %, ' + (r.vit * 100).toFixed(1) + ' %, grille ' + r.n + '×' + r.m + ', état calculé en ' + a.ms.toFixed(0) + ' ms');
      dit(r.vmax != null && isFinite(r.vmax) && r.vmax < 6 * Math.max(40, r.U) && r.div < 0.05 * r.vmax && r.travers > (banc === 'sillage' ? 2 : 0), banc + ' ' + nom + ' : eau vivante', 'vmax ' + r.vmax.toFixed(1) + ', divergence ' + r.div.toExponential(1) + ', travers ' + r.travers.toFixed(2));
      await q.close();
    }
  }
}
if (process.argv[2] === 'etats') { await etats(); await b.close(); console.log(rate ? rate + ' contrôle(s) raté(s)' : 'tout est bon'); process.exit(rate ? 1 : 0); }

/* un seul navigateur, cinq pages de front */
await Promise.all([(async () => {
  const s = await page('sillage', 390, 844);
  const r = await s.evaluate(async () => {
    const I = __si.instance, F = I._.F, U = F.entree, f = F.formes[0], D = 2 * f.taille, v = [];
    const P = I._.pas, pe = Math.max(1, Math.round(0.05 / P)), N = Math.round(7 / P); for (let i = 0; i < N; i++) { I._.un(P); if (i % pe === 0) v.push(F.sonde(f.x + 3.2 * D, f.y)[1]); if (i % 60 === 0) await new Promise((r) => setTimeout(r)); }
    // passages par zéro montants → période
    const z = []; for (let i = 1; i < v.length; i++) if (v[i - 1] < 0 && v[i] >= 0) z.push(i - 1 + v[i - 1] / (v[i - 1] - v[i]));
    const T = z.length > 1 ? (z[z.length - 1] - z[0]) / (z.length - 1) * pe * P : 0;
    const V = F.lireVitesse(), W1 = F.n + 1; let fuite = 0; for (let j = 0; j < F.m; j++) for (let i = 0; i < F.n; i++) if (Math.hypot(i + .5 - f.x, j + .5 - f.y) < f.taille * .75) fuite = Math.max(fuite, Math.abs(V[(j * W1 + i) * 4]), Math.abs(V[(j * W1 + i) * 4 + 1]));
    let q = [0, 0]; for (const i of [Math.round(f.x - 2 * D), Math.round(f.x + 4 * D)].entries()) for (let j = 0; j < F.m; j++) q[i[0]] += V[(j * W1 + i[1]) * 4];
    const g = F.garderEncre(F.wE); let ds = 0; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.l; i++) if (Math.hypot((i + .5) / F.fin - f.x, (j + .5) / F.fin - f.y) < f.taille * .7) ds += g.A[(j * g.l + i) * 4 + 3];
    return { res: F.residu(), U, D, amp: Math.max(...v) - Math.min(...v), T, St: T ? D / T / U : 0, n: z.length, fuite, q, ds };
  });
  dit(r.res.max < 0.005 * r.U, 'divergence maximale / vitesse', (r.res.max / r.U).toExponential(2));
  dit(r.fuite < 0.02 * r.U, 'vitesse au cœur du galet', r.fuite.toFixed(3)); dit(r.ds < 1e-3, 'encre dans le galet', r.ds.toFixed(4));
  dit(Math.abs(r.q[1] / r.q[0] - 1) < 0.01, 'débit amont et aval', r.q.map((x) => x.toFixed(0)).join(' / '));
  dit(r.amp > 0.5 * r.U && r.n >= 3, 'allée alternée : va-et-vient derrière le galet', (r.amp / r.U).toFixed(2) + ' U, ' + r.n + ' battements');
  dit(r.St > 0.16 && r.St < 0.32, 'nombre de Strouhal (0,2 en eau libre ; plus haut en canal étroit)', r.St.toFixed(3));
  const e = await s.evaluate(() => { const I = __si.instance, F0 = I._.F, a = F0.garderEncre(848), va = F0.lireVitesse(), e = JSON.stringify(I.etat()); I.restaurer(JSON.parse(e)); const F = I._.F, b = F.garderEncre(848), vb = F.lireVitesse(); let d = 0, s = 0, dv = 0, sv = 0; for (let i = 0; i < a.A.length; i++) { d += Math.abs(a.A[i] - b.A[i]); s += Math.abs(a.A[i]); } for (let i = 0; i < va.length; i++) { dv += Math.abs(va[i] - vb[i]); sv += Math.abs(va[i]); } return { ko: e.length / 1024, encre: d / s, vit: dv / sv }; });
  dit(e.ko < 700 && e.encre < 0.05 && e.vit < 0.03, 'état rendu (taille, écart encre, écart vitesse)', e.ko.toFixed(0) + ' Ko, ' + (e.encre * 100).toFixed(1) + ' %, ' + (e.vit * 100).toFixed(1) + ' %');
  await s.close();
})(), (async () => {
  const s = await page('sillage', 390, 844);
  const c = await s.evaluate(async () => { const I = __si.instance; I.appliquer('calme'); const F = I._.F, f = F.formes[0], v = []; for (let i = 0; i < Math.round(9 / I._.pas); i++) { I._.un(I._.pas); if (i > 7 / I._.pas && i % 3 === 0) v.push(F.sonde(f.x + 5 * f.taille, f.y)[1]); if (i % 60 === 0) await new Promise((r) => setTimeout(r)); } return (Math.max(...v) - Math.min(...v)) / F.entree; });
  // le courant met environ une traversée de cuve (5,4 s) à s'établir depuis le départ dissymétrique : on mesure après 7 s, entre 7 et 9
  dit(c < 0.05, 'eau visqueuse établie : pas de va-et-vient', c.toFixed(4)); await s.close();
})(), (async () => {
  const q = await page('aquarium', 390, 700);
  const a = await q.evaluate(async () => {
    const I = __si.instance, o = {}; I.appliquer('goutte'); I.regler('spontanees', false); I.image(0, 0.001); const F = I._.F; for (let i = 0; i < 60; i++) I._.un(I._.pas); const b0 = F.bilan();
    for (let i = 0; i < Math.round(5 / I._.pas); i++) { I._.un(I._.pas); if (i % 60 === 0) await new Promise((r) => setTimeout(r)); }
    const b1 = F.bilan(); o.bleu = b1[3] / b0[3]; o.dens = b1[5] / b0[5]; o.res = F.residu();
    const y = (p) => { F.vider(); F.verser(F.n / 2, F.m / 2, 12, [1, 0, 0, 0, 0, p], .2, 0, 0); for (let i = 0; i < 60; i++) F.pas(1 / 60); const g = F.garderEncre(F.n); let s = 0, t = 0; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.l; i++) { const v = g.A[(j * g.l + i) * 4]; s += v; t += v * (j + .5); } return t / s - g.h / 2; };
    o.y = [y(1), y(0), y(-1)];
    // tourbillon de Rankine entretenu : dix tours, la matière doit rester un disque
    F.vider(); F.nu = 0; F.pese = false; F.frein = 0;
    F.partir('vec2 vit(vec2 s){ vec2 q = (s - .5) * uN; float r = length(q), R = uN.x * .36; return 3.1416 * vec2(-q.y, q.x) * (1. - smoothstep(R, R * 1.25, r)); }', null);
    F.verser(F.n / 2 + 30, F.m / 2, 9, [1, 0, 0, 0, 0, 0], .1, 0, 0); const g0 = F.garderEncre(F.wE), M = (g) => { let m = 0; for (let i = 0; i < g.A.length; i += 4) m = Math.max(m, g.A[i]); return m; }, C2 = (g) => { let s = 0; for (let i = 0; i < g.A.length; i += 4) s += g.A[i] * g.A[i]; return s; };
    for (let i = 0; i < 240; i++) F.pas(1 / 60); const g1 = F.garderEncre(F.wE); o.net = C2(g1) / C2(g0); o.max = M(g1); return o;
  });
  dit(Math.abs(a.bleu - 1) < 0.03, 'encre conservée après 5 s (bleu)', (a.bleu * 100).toFixed(2) + ' %'); dit(Math.abs(a.dens - 1) < 0.03, 'densité conservée', (a.dens * 100).toFixed(2) + ' %');
  dit(a.y[0] < -4 && Math.abs(a.y[1]) < 1 && a.y[2] > 4, 'lourde descend, neutre reste, légère monte (cases)', a.y.map((v) => v.toFixed(1)).join(' / '));
  dit(a.net > 0.9, 'netteté gardée après deux tours (énergie de contraste)', (a.net * 100).toFixed(1) + ' %');
})(), (async () => {
  const k = await page('rivieres', 844, 390); const kh = await k.evaluate(async () => {
    const I = __si.instance, mes = async (id) => { I.appliquer(id); const Q = I._; for (let i = 0; i < Math.round(15 / Q.pas); i++) { Q.un(Q.pas); if (i % 30 === 0) { Q.F.sonde(1, 1); await new Promise((r) => setTimeout(r)); } }
      const F = Q.F, V = F.lireVitesse(), W = F.n + 1, e = (a, b) => { let s = 0, n = 0; for (let i = Math.round(a * F.n); i < b * F.n; i++) for (let j = Math.round(F.m * .4); j < F.m * .6; j++) { s += V[(j * W + i) * 4 + 1] ** 2; n++; } return Math.sqrt(s / n) / F.ecart; }; return [e(.02, .1), e(.55, .8)]; };
    return { v: await mes('volutes'), c: await mes('calme') }; });
  dit(kh.v[1] > 0.12, 'rivières : la frontière s’enroule en aval (vitesse transverse / écart)', kh.v.map((x) => x.toFixed(3)).join(' puis ')); dit(kh.c[1] < 0.02, 'rivières rangées (Richardson 0,42) : frontière plane', kh.c.map((x) => x.toFixed(4)).join(' puis ')); await k.close();
})(), (async () => {
  const t = await page('champignons', 844, 390); const rt = await t.evaluate(async () => { const I = __si.instance, Q = I._, F = Q.F; I.regler('seul', false); I.preparer(); for (let i = 0; i < Math.round(6 / Q.pas); i++) { Q.un(Q.pas); if (i % 30 === 0) { F.sonde(1, 1); await new Promise((r) => setTimeout(r)); } }
    const V = F.lireVitesse(), W = F.n + 1, e = [0, 0]; for (let j = 4; j < F.m - 4; j++) for (let i = 0; i < F.n; i++) e[i < F.n / 2 ? 0 : 1] += V[(j * W + i) * 4 + 1] ** 2; return e.map((x) => Math.sqrt(x / (F.n * F.m / 2))); });
  dit(rt[0] > 4 && rt[1] < 0.03 * rt[0], 'cuves jumelles : une fleurit, l’autre dort (cases/s)', rt.map((x) => x.toFixed(3)).join(' / '));
})()]);
await b.close(); console.log(rate ? rate + ' contrôle(s) raté(s)' : 'tout est bon'); process.exit(rate ? 1 : 0);

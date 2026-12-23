/* La vitre : contrôles. node verif-vitre.mjs          (calcul seul, sans navigateur)
                        node verif-vitre.mjs --page   (avec la page) */
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const ICI = path.dirname(new URL(import.meta.url).pathname);
let rates = 0; const dit = (ok, t) => { console.log((ok ? 'ok   ' : 'RATE ') + t); if (!ok) rates++; };
const f = { CR: {} }; new Function('window', fs.readFileSync(path.join(ICI, 'cr-vitre-sim.js'), 'utf8'))(f);
const neuve = (g) => f.CR.vitreSim.creer({ l: 1152, h: 1536, graine: g || 11, p: { froid: 0.6, humide: 0.62, poussiere: 0.5 } });
const pas = (S, s) => { for (let i = Math.round(s * 30); i > 0; i--) { S.pas(); S.nt = 0; S.contacts.length = 0; } };
const ecart = (A, B, dedans) => { let n = 0, d = 0; for (let j = 0; j < A.fh; j++) for (let i = 0; i < A.fl; i++) { if (!dedans(i * A.F, j * A.F)) continue; const a = A.ep[j * A.fl + i] > 60, b = B.ep[j * A.fl + i] > 60; if (a || b) n++; if (a !== b) d++; } return d / Math.max(1, n); };

/* 1. jumelles sans geste : la même glace, à la maille près */
let A = neuve(), B = neuve(); pas(A, 40); pas(B, 40);
dit(ecart(A, B, () => true) === 0, 'deux vitres sans geste : aucune maille ne diffère après 40 s (couverture ' + A.couverture().toFixed(2) + ')');
/* 2. un seul point chauffé : l'écart naît là et reste autour */
A = neuve(); B = neuve(); pas(A, 20); pas(B, 20); const X = 560, Y = 700;
for (let i = 0; i < 60; i++) { B.souffler(X, Y, 90, 1); B.doigt(X, Y, X, Y, 26, 0.7); pas(A, 1 / 30); pas(B, 1 / 30); } pas(A, 40); pas(B, 40);
const pres = ecart(A, B, (x, y) => Math.hypot(x - X, y - Y) < 150), loin = ecart(A, B, (x, y) => Math.hypot(x - X, y - Y) > 450);
dit(pres > 0.15 && loin < pres * 0.35, 'un point chauffé : écart ' + (pres * 100).toFixed(0) + ' % près du geste, ' + (loin * 100).toFixed(1) + ' % loin de lui');
/* 3. la repousse prend la forme du geste : la glace NÉE APRÈS le geste dessine ce geste, pas un autre */
const GESTES = { barre: [[320, 760, 820, 760]], montant: [[570, 480, 570, 1040]], croix: [[380, 560, 760, 960], [760, 560, 380, 960]] };
const boite = (x, y) => x > 260 && x < 880 && y > 420 && y < 1100, R = 30, cartes = {}, masques = {};
for (const nom in GESTES) {
  const S = neuve(); pas(S, 34); const t0 = S.t;
  for (const [x0, y0, x1, y1] of GESTES[nom]) for (let k = 0; k < 24; k++) { const a = k / 24, b = (k + 1) / 24; for (let z = 0; z < 2; z++) S.doigt(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, R, 1.5); pas(S, 1 / 30); }
  const rase = S.couverture(); pas(S, 60); S.t0 = t0; cartes[nom] = S.nee(t0 + 0.8); cartes[nom].reprise = S.couverture() - rase;
  masques[nom] = (x, y) => GESTES[nom].some(([a, b, c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)); return Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t) < R + 4; });
}
const accord = (c, m) => { let vp = 0, n = 0, p = 0; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.l; i++) { const x = i * 2, y = j * 2; if (!boite(x, y)) continue; const a = c.d[j * c.l + i], b = m(x, y); if (a) n++; if (b) p++; if (a && b) vp++; } return { purete: vp / Math.max(1, n), rempli: vp / Math.max(1, p) }; };
for (const g of Object.keys(GESTES)) { const s = Object.keys(GESTES).map((m) => accord(cartes[g], masques[m])), i = Object.keys(GESTES).indexOf(g), propre = s[i], autres = Math.max(...s.filter((_, k) => k !== i).map((q) => q.rempli)); dit(propre.rempli > autres * 1.35, `repousse « ${g} » : ${(propre.rempli * 100).toFixed(0)} % du tracé regelé contre ${(autres * 100).toFixed(0)} % au mieux pour un autre geste (${(propre.purete * 100).toFixed(0)} % de la glace neuve est dans le tracé)`); }
/* 4. coût */
A = neuve(); let t = performance.now(); pas(A, 40); t = performance.now() - t; dit(t / 40 < 60, 'calcul : ' + (t / 40).toFixed(1) + ' ms par seconde simulée');

if (process.argv.includes('--page')) {
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
  const { chromium } = pw;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), er = [];
  p.on('pageerror', (e) => er.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') er.push(m.text()); });
  await p.goto('file://' + path.join(ICI, 'banc-vitre.html') + '?gel'); await p.waitForFunction(() => window.__cr);
  const r = await p.evaluate(async () => {
    const i = __cr.instance, _ = i._, o = {}, c = document.querySelector('canvas'), T = document.createElement('canvas'); T.width = 195; T.height = 422; const x = T.getContext('2d', { willReadFrequently: true });
    const lire = () => { i.image(1, 0.0001); x.drawImage(c, 0, 0, 195, 422); return x.getImageData(0, 0, 195, 422).data; };
    const noirs = (d) => { let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.max(d[k], d[k + 1], d[k + 2]) === 0) n++; return n; };
    await CR.vitreRendu.pret(); o.noirs = noirs(lire()); o.pas = {};
    for (const ms of [16, 33, 120, 300]) { const n = _.S.n, t = 3; for (let k = 0; k < t * 1000 / ms; k++) i.image(k, ms / 1000); o.pas[ms] = (_.S.n - n) / t; }
    const som = () => { let s = 0; for (let k = 0; k < _.S.ep.length; k++) s = (s * 31 + _.S.ep[k]) >>> 0; return s; };
    _.geste('d', 300, 700, 420, 760, 30, 1.5); _.avancer(3); const e = JSON.parse(JSON.stringify(i.etat())), h0 = som(); _.neuve('aube', 99); i.restaurer(e); o.etat = som() === h0;
    i.pause(true); i.action('filtres'); _.g.filtres = 1; _.g.tourne = false; const s1 = som(), a = lire().slice(); i.regler('croise', 20); const b2 = lire(); let d = 0; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - b2[k]) > 24) d++; o.filtres = d / (a.length / 4); o.glaceFixe = som() === s1; o.noirsFiltres = noirs(b2);
    const f = await i.photo(1200); o.photo = [f.width, f.height]; const pl = i.plaque(); o.plaque = pl.carte.donnees.length; i.action('filtres'); _.g.filtres = 0; i.pause(false);
    const V = CR.vitreVignette(512, 420); const q = performance.now(); for (let k = 0; k < 20; k++) V.image(k, 0.12); o.vignette = (performance.now() - q) / 20; V.detruire(); o.rates = CR.noyau.rates; return o;
  });
  dit(!er.length, 'aucune erreur ' + er.slice(0, 2)); dit(r.noirs === 0 && r.noirsFiltres === 0, 'aucun pixel noir absolu (' + r.noirs + ', filtres ' + r.noirsFiltres + ')');
  dit(Object.values(r.pas).every((n) => Math.abs(n - 30) < 0.7), 'temps réel à toute cadence : ' + JSON.stringify(r.pas) + ' pas par seconde');
  dit(r.etat, 'etat() puis restaurer() : la même glace'); dit(r.glaceFixe && r.filtres > 0.05, 'tourner un filtre change ' + (r.filtres * 100).toFixed(0) + ' % des pixels, aucun cristal');
  dit(r.photo[0] === 1200 && r.plaque > 1e6 && !r.rates, 'photo ' + r.photo + ', plaque ' + r.plaque + ' octets, vignette ' + r.vignette.toFixed(1) + ' ms (rendu logiciel)'); await b.close();
}
console.log(rates ? rates + ' échec(s)' : 'tout passe'); process.exit(rates ? 1 : 0);

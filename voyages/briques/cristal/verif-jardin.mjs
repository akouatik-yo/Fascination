/* Contrôle du banc « jardin » : calcul (couleur, bilan, reprise d'état) puis vues dans la page.
   node verif-jardin.mjs [dossier de captures] */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module';
const ICI = path.dirname(new URL(import.meta.url).pathname), RAC = path.join(ICI, '..'), SORTIE = process.argv[2] || null;
const exiger = createRequire(import.meta.url); let pw = null; for (const c of ['playwright', '/opt/node22/lib/node_modules/playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) { try { pw = exiger(c); break; } catch (e) { /* suivant */ } }
let fautes = 0; const dire = (ok, t) => { if (!ok) fautes++; console.log((ok ? 'bon    ' : 'FAUTE  ') + t); };
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
const srv = http.createServer((q, r) => { try { const f = path.join(RAC, decodeURIComponent(q.url.split('?')[0])); r.setHeader('content-type', T[f.split('.').pop()] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.statusCode = 404; r.end(); } });
await new Promise((o) => srv.listen(0, o));
const nav = await pw.chromium.launch(), page = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), erreurs = [];
page.on('console', (m) => { if (m.type() === 'error' || /nuanceur/.test(m.text())) erreurs.push(m.text().slice(0, 1500)); }); page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(`http://127.0.0.1:${srv.address().port}/cristal/banc-jardin.html?gel`); await page.waitForFunction(() => window.__cr);
const calc = await page.evaluate(() => {
  const B = CR.bismuth, J = CR.jardinCroissance, o = {}; let e = 0; for (let d = 0; d < 320; d += 10) for (const c of [0.2, 0.6, 1]) for (let l = 0.4; l < 0.75; l += 0.05) { const R = B.reflet(l, d, c); if (!(R >= 0 && R <= 1)) e++; }
  o.borne = e; o.nu = B.reflet(0.55, 0, 1); const n = B.indiceBi(0.55); o.attendu = ((n[0] - 1) ** 2 + n[1] ** 2) / ((n[0] + 1) ** 2 + n[1] ** 2);
  const a = new B.Amas(3), b = new B.Amas(3); a.avancer(30); for (let i = 0; i < 120; i++) b.avancer(0.25); o.pas = Math.max(...a.cristaux.map((c, i) => Math.abs(c.n - b.cristaux[i].n)));
  const x = B.Amas.de(JSON.parse(JSON.stringify(a.etat()))), l1 = [], l2 = []; a.barres((q) => l1.push([...q].map((v) => v.toFixed(2)).join())); x.barres((q) => l2.push([...q].map((v) => v.toFixed(2)).join())); o.reprise = l1.length === l2.length && l1.filter((v, i) => v !== l2[i]).length < l1.length * 0.01; o.barres = l1.length;
  const v = new J.Verre('cuivre', 7); v.avancer(6); o.niveau = v.niveau; o.sursat = v.sursat; const w = new J.Verre('cuivre', 7); for (let i = 0; i < 300; i++) w.avancer(0.02); o.jour = Math.abs(v.cristaux[0].t - w.cristaux[0].t); return o;
});
dire(calc.borne === 0, 'part renvoyée entre 0 et 1 partout'); dire(Math.abs(calc.nu - calc.attendu) < 1e-6, 'métal nu : ' + calc.nu.toFixed(3) + ' (formule directe ' + calc.attendu.toFixed(3) + ')');
dire(calc.pas < 1e-6, 'croissance indépendante du pas'); dire(calc.reprise, 'reprise d’état du bismuth, ' + calc.barres + ' barres'); dire(calc.jour < 0.01, 'verre indépendant du pas'); dire(calc.niveau < 2 && calc.sursat > -0.02, 'eau qui baisse, solution saturée');
const VUES = [
  ['p1', 390, 844, "i.appliquer('naissance')", 1], ['p2', 390, 844, "i.appliquer('naissance'); for(let k=0;k<44;k++) i.image(0,.5)", 1], ['p3', 390, 844, "i.appliquer('argent')", 1], ['p4', 390, 844, "i.appliquer('arcenciel')", 1],
  ['m1', 390, 844, "i.appliquer('arcenciel'); i.restaurer({pres:true,oeil:[.34,.78,.42]})", 1], ['m2', 390, 844, "i.appliquer('arcenciel'); i.restaurer({soir:true,pres:true,oeil:[-.30,.70,.46]})", 1], ['v1', 390, 844, "i.restaurer({soir:false,pres:false}); i.appliquer('cuivre')", 1], ['v2', 390, 844, "i.appliquer('cuivre'); i.restaurer({soir:false,oeil:[.1,.14,.5]})", 1],
  ['f1', 390, 844, "i.restaurer({pres:false,soir:false}); i.appliquer('arcenciel'); i.recommencer(); for(let k=0;k<13;k++) i.image(0,.5)", 1],
  ['l1', 1200, 720, "i.appliquer('arcenciel')", 1], ['l2', 1200, 720, "i.appliquer('cuivre')", 1]];
const choix = (process.env.VUES || '').split(',').filter(Boolean);
for (const [nom, l, h, code] of VUES) {
  if (choix.length && !choix.includes(nom)) continue;
  await page.setViewportSize({ width: l, height: h }); await page.waitForTimeout(120);
  const r = await page.evaluate((c) => { const i = __cr.instance; (new Function('i', c))(i); const t0 = performance.now(); for (let k = 0; k < 22; k++) i.image(k / 30, 0.03); const t = document.querySelector('.cr-toile'), s = document.createElement('canvas'); s.width = t.width; s.height = t.height; s.getContext('2d').drawImage(t, 0, 0); const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; let noir = 0, m = 0; for (let k = 0; k < d.length; k += 4) { const v = Math.max(d[k], d[k + 1], d[k + 2]); if (v === 0) noir++; m += v; } return { noir, m: m / d.length * 4, ms: (performance.now() - t0) / 22, url: s.toDataURL('image/png') }; }, code);
  dire(r.m > 18 && r.noir < 400, nom + ' : clarté ' + r.m.toFixed(0) + ', pixels tout noirs ' + r.noir + ', ' + r.ms.toFixed(0) + ' ms par image (rendu logiciel)');
  if (SORTIE) fs.writeFileSync(path.join(SORTIE, nom + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
}
const pl = await page.evaluate(() => { const i = __cr.instance; i.appliquer('arcenciel'); const p = i.plaque(), a = CR.noyau.plaqueLire(p); i.appliquer('cuivre'); const q = CR.noyau.plaqueLire(i.plaque()); const plein = (x) => { let s = 0; for (let k = 0; k < x.rvb.length; k += 3) if (x.rvb[k]) s++; return s / (x.l * x.h); }; return [plein(a), plein(q)]; });
dire(pl[0] > 0.3 && pl[1] > 0.1, 'plaques : bismuth ' + pl[0].toFixed(2) + ', verre ' + pl[1].toFixed(2)); const perte = await page.evaluate(async () => { const i = __cr.instance, c = document.querySelector('.cr-toile'), x = c.getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise((o) => setTimeout(o, 300)); i.image(0, 0.03); x.restoreContext(); await new Promise((o) => setTimeout(o, 900)); for (let k = 0; k < 4; k++) i.image(0, 0.03); const l = CR.noyau.lumiere(document.querySelector('.cr-hote')); return l && l.max; });
dire(perte > 60, 'perte de contexte rattrapée, éclat ' + Math.round(perte)); dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
await nav.close(); srv.close(); process.exit(fautes ? 1 : 0);

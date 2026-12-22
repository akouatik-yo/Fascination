// Le Graveur à deux mains — contrôle du trait et du tirage : node verif-tirage.mjs   (Chromium sans tête, hors ligne)
// Trait : même dépôt quelle que soit la découpe des points, aucun trou, accumulation aux croisements.
// Cuivre : union des sillons, encre qui reste dans les creux, image inversée de gauche à droite (et seulement ainsi), gestes au doigt.
import { createRequire } from 'node:module';
let pw; for (const b of [import.meta.url, '/opt/node-tools/node_modules/']) { try { pw = createRequire(b)('playwright'); break; } catch (e) { /* suivant */ } }
const ICI = new URL('.', import.meta.url).href, nav = await pw.chromium.launch(); let faux = 0;
const dit = (ok, nom, v) => { if (!ok) faux++; console.log((ok ? 'ok   ' : 'FAUX ') + nom + (v == null ? '' : ' : ' + v)); };
const page = async (f) => { const p = await nav.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', (e) => dit(false, 'erreur ' + f, e.message)); p.on('console', (m) => { if (/nuanceur|lien /.test(m.text())) dit(false, 'nuanceur', m.text().slice(0, 300)); }); p.on('request', (r) => { if (/^https?:/.test(r.url())) dit(false, 'réseau', r.url()); }); await p.goto(ICI + f); await p.waitForTimeout(300); return p; };

/* ── le trait ── */
{
  const p = await page('banc-trait.html?vite=0');
  const r = await p.evaluate(() => {
    const { C } = __trait; __trait.pause(true); const lire = (t) => C.lire(t.depot());
    const pts = GV.trait.essai(1), n = pts.length / 4, o = { taille: 1024, support: { rendu: 'ivoire' }, outil: { largeur: .4 } };
    const a = GV.trait.creer(C.gl, o); a.ajouter(pts); const A = lire(a);
    const b = GV.trait.creer(C.gl, o); let i = 0, g = 7; while (i < n) { g = (g * 16807) % 2147483647; const k = 1 + g % 900; b.ajouter(pts.subarray(i * 4, Math.min(n, i + k) * 4)); i += k; } const B = lire(b);
    let ecart = 0, max = 0; for (let k = 3; k < A.length; k += 4) { ecart = Math.max(ecart, Math.abs(A[k] - B[k])); max = Math.max(max, A[k]); }
    // aucun trou : le long du parcours, le dépôt bilinéaire ne tombe jamais sous 60 % de la charge la plus faible d'un trait seul
    let trou = 9; for (let k = 60; k < n; k += 7) { const x = (pts[k * 4] / 240 + .5) * 1024 - .5, y = (.5 - pts[k * 4 + 1] / 240) * 1024 - .5, X = Math.floor(x), Y = Math.floor(y), f = x - X, h = y - Y, v = (u, w) => A[(w * 1024 + u) * 4 + 3]; trou = Math.min(trou, (v(X, Y) * (1 - f) + v(X + 1, Y) * f) * (1 - h) + (v(X, Y + 1) * (1 - f) + v(X + 1, Y + 1) * f) * h); }
    // croix : deux traits larges
    const c = GV.trait.creer(C.gl, { taille: 1024, outil: { largeur: 3 } }), l = (x0, y0, x1, y1, t) => { const q = [x0, y0, 0, t]; for (let k = 0; k <= 100; k++) q.push(x0 + (x1 - x0) * k / 100, y0 + (y1 - y0) * k / 100, 1, t + k * .005); q.push(x1, y1, 0, t + .5); return new Float32Array(q); };
    c.ajouter(l(-50, 0, 50, 0, 0)); c.ajouter(l(0, -50, 0, 50, 1)); const D = lire(c), at = (x, y) => D[(Math.round((.5 - y / 240) * 1024) * 1024 + Math.round((x / 240 + .5) * 1024)) * 4 + 3];
    // plume levée : rien entre deux traits
    const vide = at(-20, -20), t0 = performance.now(); for (let k = 0; k < 40; k++) { b.ajouter(pts.subarray(k * 160, k * 160 + 160)); b.texture(); } C.gl.finish(); const ms = (performance.now() - t0) / 40;
    const s = a.svg(); return { ecart, max, trou, croix: at(0, 0) / at(20, 0), vide, ms, svg: s.length, chemins: (s.match(/<path/g) || []).length, err: C.gl.getError() };
  });
  dit(r.ecart < .02, 'même dépôt d’un bloc ou en morceaux', r.ecart.toFixed(4) + ' (max ' + r.max.toFixed(1) + ')'); dit(r.trou > .5, 'trait sans trou, dépôt minimal', r.trou.toFixed(2)); dit(r.croix > 1.85 && r.croix < 2.15, 'croisement : charge doublée', r.croix.toFixed(2));
  dit(r.vide === 0, 'plume levée : rien'); dit(r.svg > 1000 && r.svg < 3e6, 'SVG', Math.round(r.svg / 1024) + ' Ko, ' + r.chemins + ' tracés'); dit(r.err === 0, 'aucune erreur GL'); console.log('     image par image (40 points, 2048 non testé ici) : ' + r.ms.toFixed(1) + ' ms');
  await p.close();
}
/* ── le cuivre ── */
{
  const p = await page('banc-cuivre.html');
  const r = await p.evaluate(async () => {
    const { inst, boucle } = __gv; if (boucle.arreter) boucle.arreter(); const F = GV.trait.essai('F'); inst.charger({ nom: 'F', machine: 'pendules', parametres: {}, points: F, outil: {}, support: {} }, { fini: true });
    const pl = inst.plaque, C = inst.C, S = C.lire(pl.S); let sm = 0; for (let k = 0; k < S.length; k += 4) sm = Math.max(sm, S[k]);
    inst.montrer('essuyer', 0); const m0 = pl.mesurer(); inst.montrer('papier', 0); const m1 = pl.mesurer(); inst.montrer('montrer', 1);
    const cv = await pl.photo(592, { encre: 'noir' }), d = cv.getContext('2d').getImageData(0, 0, 592, 592).data, noir = (x, y) => 255 - d[(Math.round(296 - y * 2) * 592 + Math.round(296 + x * 2)) * 4];
    const occ = new Set(), cle = (x, y) => Math.round(x / 3) + ',' + Math.round(y / 3); for (let k = 0; k < F.length; k += 4) if (F[k + 2] > 0) for (let a = -6; a <= 6; a += 3) for (let b = -6; b <= 6; b += 3) occ.add(cle(F[k] + a, F[k + 1] + b));
    // l'image imprimée doit être celle du miroir gauche-droite ; pour toute autre hypothèse, on ne regarde que les points où elle diffère de ce miroir
    const corr = (fx, fy) => { let a = 0, n = 0; for (let k = 0; k < F.length; k += 12) if (F[k + 2] > 0 && ((fx < 0 && fy > 0) || !occ.has(cle(-fx * F[k], fy * F[k + 1])))) { a += noir(fx * F[k], fy * F[k + 1]); n++; } return a / n; };
    let fond = 0, nf = 0; for (let x = -100; x <= 100; x += 9) for (let y = -100; y <= -80; y += 5) { fond += noir(x, y); nf++; }
    return { sm, m0, m1, id: corr(1, 1), lat: corr(-1, 1), ver: corr(1, -1), tour: corr(-1, -1), fond: fond / nf };
  });
  dit(r.sm <= 1.8 && r.sm > .6, 'sillons réunis, jamais additionnés (profondeur max)', r.sm.toFixed(2)); dit(r.m0[0] > .8 && r.m1[0] < .22 && r.m1[1] > .85, 'essuyé : surface ' + r.m0[0].toFixed(2) + ' → ' + r.m1[0].toFixed(2) + ', creux', r.m1[1].toFixed(2));
  dit(r.lat - r.fond > 4 * Math.max(r.id - r.fond, r.ver - r.fond, r.tour - r.fond, 1), 'inversion latérale seulement', `gauche-droite ${r.lat.toFixed(0)}, identique ${r.id.toFixed(0)}, haut-bas ${r.ver.toFixed(0)}, demi-tour ${r.tour.toFixed(0)}, fond ${r.fond.toFixed(0)}`);
  // les gestes, au vrai pointeur
  const g = async (f, a) => p.evaluate(f, a), im = (n) => g((n) => { for (let k = 0; k < n; k++) __gv.inst.image(0, 1 / 30); }, n || 1);
  await g(() => __gv.inst.montrer('encrer', 0)); await im(2); const e0 = await g(() => __gv.inst.plaque.mesurer()[0]);
  await p.mouse.move(150, 420); await p.mouse.down(); for (let k = 0; k <= 8; k++) await p.mouse.move(120 + k * 18, 440); await p.mouse.up(); const e1 = await g(() => __gv.inst.plaque.mesurer()[0]); dit(e1 > e0 + .05, 'tamponner au doigt', e0.toFixed(2) + ' → ' + e1.toFixed(2));
  await g(() => __gv.inst.montrer('essuyer', 0)); await im(2); await p.mouse.move(80, 430); await p.mouse.down(); for (let j = 0; j < 4; j++) for (let k = 0; k <= 10; k++) await p.mouse.move(j % 2 ? 310 - k * 23 : 80 + k * 23, 400 + j * 25); await p.mouse.up(); const e2 = await g(() => __gv.inst.plaque.mesurer()[0]); dit(e2 < .85, 'essuyer au doigt', e2.toFixed(2));
  await g(() => __gv.inst.montrer('presse', .02)); await im(2); const c = await g(() => { const i = __gv.inst; return i.ecran(GV.presse.ROUE); }); await p.mouse.move(c[0] + 90, c[1]); await p.mouse.down(); for (let k = 1; k <= 60; k++) { const a = -k * .09; await p.mouse.move(c[0] + 90 * Math.cos(a), c[1] + 90 * Math.sin(a)); await im(1); } await p.mouse.up(); const av = await g(() => __gv.inst.avance); dit(av > -300, 'tourner la roue fait avancer le plateau', av.toFixed(0) + ' mm');
  await g(() => __gv.inst.montrer('soulever', 0)); await im(2); await p.mouse.move(190, 640); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(190, 640 - k * 18); await im(2); } const lv = await g(() => __gv.inst.leve); dit(lv > .25 && lv < .8, 'soulever suit le doigt', lv.toFixed(2)); await p.mouse.move(190, 180, { steps: 6 }); await p.mouse.up(); await im(60); dit(await g(() => __gv.inst.etape) === 'montrer', 'lâcher haut : la feuille se retourne vers toi');
  const e = await g(() => { const i = __gv.inst; i.montrer('soulever', .4); const a = JSON.parse(JSON.stringify(i.etat())); i.restaurer(a); const b = i.etat(); return [a.etape, b.etape, a.leve, b.leve, i.C.gl.getError()]; }); dit(e[0] === e[1] && Math.abs(e[2] - e[3]) < .02 && !e[4], 'état restauré', e.join(' '));
  // l'essuyage personnel : un geste au doigt, gardé, rejoué au même endroit
  await g(() => __gv.inst.montrer('essuyer', .5)); await im(2); await p.mouse.move(110, 470); await p.mouse.down(); for (let k = 0; k <= 12; k++) await p.mouse.move(110 + k * 14, 470 + 20 * Math.sin(k)); await p.mouse.up();
  const re = await g(() => { const i = __gv.inst, C = i.C, a = C.lire(i.plaque.encre), t = JSON.stringify(i.etat()); i.montrer('graver', 1); i.restaurer(JSON.parse(t)); const b = C.lire(i.plaque.encre); let m = 0; for (let k = 0; k < a.length; k += 4) m = Math.max(m, Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1])); return [m, t.length]; }); dit(re[0] < .02, 'essuyage personnel retrouvé (écart max)', re[0].toFixed(3) + ', état de ' + Math.round(re[1] / 1024) + ' Ko');
  // les trois manières, et le calque
  for (const m of ['fin', 'ancien', 'lumineux']) { const v = await g((m) => { const i = __gv.inst; i.appliquer(m); i.montrer('montrer', 1); i.image(0, 0); i.agir('suite'); i.image(0, 0); return [i.etape, i.plaque.matiere.nom, i.C.gl.getError()]; }, m); dit(v[0] === 'encrer' && !v[2], 'manière « ' + v[1] + ' », puis même plaque encrée à nouveau'); }
  await g(() => { __gv.inst.regler('dessin', 'nautile'); __gv.inst.montrer('comparer', 1); }); await im(2); await p.mouse.move(110, 380); await p.mouse.down(); for (let k = 1; k <= 10; k++) await p.mouse.move(110 + k * 20, 380); await p.mouse.up(); await im(50); dit(Math.abs(await g(() => __gv.inst.cq)) < .02, 'le calque se rabat au doigt');
  // perte de contexte, au milieu du soulèvement
  const pc = await g(async () => { const i = __gv.inst; i.montrer('soulever', .4); for (let k = 0; k < 3; k++) i.image(0, .03); const lire = () => { const c = document.createElement('canvas'); c.width = 97; c.height = 211; i.image(0, 0); c.getContext('2d').drawImage(document.querySelector('canvas'), 0, 0, 97, 211); return c.getContext('2d').getImageData(0, 0, 97, 211).data; }; const a = lire(); i.C.forcerPerte(); await new Promise((r) => setTimeout(r, 300)); i.image(0, .03); i.C.forcerRetour(); await new Promise((r) => setTimeout(r, 900)); for (let k = 0; k < 3; k++) i.image(0, .03); const b = lire(); let s = 0, n = 0; for (let k = 0; k < a.length; k++) { s += Math.abs(a[k] - b[k]); n += b[k]; } return [s / a.length, n / b.length, i.etape, i.C.gl.getError()]; }); dit(pc[0] < 6 && pc[1] > 60 && pc[2] === 'soulever' && !pc[3], 'perte de contexte rattrapée, même image (écart moyen)', pc.map((x) => typeof x === 'number' ? x.toFixed(2) : x).join(' '));
  await p.close();
}
await nav.close(); console.log(faux ? faux + ' contrôle(s) en échec' : 'tout est bon'); process.exit(faux ? 1 : 0);

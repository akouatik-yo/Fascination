/* Cherche et trouve : essais sans navigateur (node essais.mjs).
   Géométrie des formes, vue à pas fixe (même arrivée à 16, 33, 120 et 300 ms par image), bords, mémoire, recettes sonores, données livrées. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const boite = new Map();
const monde = { localStorage: { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, v) } };
monde.window = monde; vm.createContext(monde);
for (const f of ['ct-noyau.js', 'ct-camera.js', 'ct-son.js', 'ct-donnees.js']) vm.runInContext(fs.readFileSync(path.join(ICI, f), 'utf8'), monde, { filename: f });
const CT = monde.CT;
let n = 0, ko = 0;
const ok = (v, quoi) => { n++; if (!v) { ko++; console.error('✗ ' + quoi); } };

// géométrie
const carre = [[10, 10], [30, 10], [30, 30], [10, 30]];
ok(CT.geo.dedans(carre, 20, 20) && !CT.geo.dedans(carre, 40, 20), 'dedans / dehors');
ok(Math.abs(CT.geo.distance(carre, 36, 20) - 6) < 1e-9, 'distance au bord');
ok(CT.geo.centre(carre).every((v) => Math.abs(v - 20) < 1e-9), 'centre');
ok(CT.geo.touche([carre], 0, 51, 20, 1, 1) && !CT.geo.touche([carre], 0, 53, 20, 1, 1), 'vue entière : 22 px de marge autour du contour');
ok(!CT.geo.touche([carre], 0, 45, 20, 1, 4) && CT.geo.touche([carre], 0, 40, 20, 1, 4), 'zoom ×4 : la marge tombe à 11 px');
ok(CT.geo.tolerance(20) === 10, 'jamais moins de 10 px');
const voisin = [[40, 10], [60, 10], [60, 30], [40, 30]];
ok(CT.geo.touche([carre, voisin], 0, 33, 20, 1, 1) && !CT.geo.touche([carre, voisin], 0, 37, 20, 1, 1), 'la marge ne prend rien à une voisine plus proche du doigt');
ok(!CT.geo.touche([carre, voisin], 0, 45, 20, 1, 1) && CT.geo.touche([carre, voisin], 1, 45, 20, 1, 1), 'dedans une voisine : c’est elle');

// vue : cadrage, bords, indépendance de la cadence
const vue = () => { const c = CT.camera(); c.image(1672, 941, 1672); c.regler({ x: 84, y: 10, l: 1100, h: 690 }); c.contenir(); return c; };
const finir = (c, dt) => { let t = 0; while (c.avancer(dt) && t < 20) t += dt; return t; };
{
  const c = vue(); const [x0, y0] = c.ecran(0, 0), [x1, y1] = c.ecran(1672, 941);
  ok(x0 >= 84 - 1e-6 && x1 <= 1184 + 1e-6 && y0 >= 10 - 1e-6 && y1 <= 700 + 1e-6, 'au repos, toute l’image tient dans le cadre');
  const r = c.point(...c.ecran(300, 400)); ok(Math.hypot(r[0] - 300, r[1] - 400) < 1e-6, 'aller-retour écran / image');
}
const arrivees = [0.016, 0.033, 0.12, 0.3].map((dt) => {
  const c = vue(); c.molette(600, 350, 3); c.saisir(); c.glisser(-40, -25); c.lacher(-1400, -600);
  ok(finir(c, dt) < 6, 'l’inertie s’arrête (' + dt * 1000 + ' ms)');
  return [c.x, c.y, c.s];
});
for (const a of arrivees.slice(1)) ok(Math.hypot(a[0] - arrivees[0][0], a[1] - arrivees[0][1]) < 0.5, 'même arrivée quelle que soit la cadence : ' + a.map((v) => v.toFixed(2)));
{
  const c = vue(); c.molette(600, 350, 3); c.saisir(); c.glisser(5000, 5000); c.lacher(0, 0); finir(c, 0.033);
  const L = c.limites(c.s); ok(c.x >= L.x0 - 0.5 && c.y >= L.y0 - 0.5, 'le bord rattrape après un glissé trop loin');
  c.saisir(); c.pincer(600, 350, 40); ok(c.s > c.smax && c.s <= c.smax * 1.6, 'pincer trop fort résiste'); c.lacher(0, 0); finir(c, 0.016);
  ok(Math.abs(c.s - c.smax) < 1e-6, 'puis revient au plus grand zoom permis');
  c.saisir(); c.pincer(600, 350, 0.001); c.lacher(0, 0); finir(c, 0.12);
  ok(Math.abs(c.s - c.smin) < 1e-6 && Math.abs(c.x - 836) < 0.5 && Math.abs(c.y - 470.5) < 0.5, 'dézoom : l’image revient au milieu');
  c.saisir(); c.lacher(0, 0); c.aller(1600, 900, c.smin * 3, 0.5); finir(c, 0.033);
  const M = c.limites(c.s); ok(Math.abs(c.x - M.x1) < 1e-6 && Math.abs(c.y - M.y1) < 1e-6, 'un vol vers un coin s’arrête au bord');
}
// le point pincé ne glisse pas
{
  const c = vue(); c.molette(600, 350, 2); const avant = c.point(500, 300); c.saisir(); c.pincer(500, 300, 1.3); const apres = c.point(500, 300);
  ok(Math.hypot(avant[0] - apres[0], avant[1] - apres[1]) < 1e-6, 'le point sous les doigts reste sous les doigts');
}

// mémoire
{
  const t = { id: 'x', devinettes: [{ cle: 'a' }, { cle: 'b' }, { cle: 'c' }] }, M = CT.memoire;
  M.lire(); ok(M.suivante(t, 0, 1) === 0, 'première devinette'); M.noter('x', 'b'); ok(M.suivante(t, 1, 1) === 2 && M.suivante(t, 1, -1) === 0, 'on saute ce qui est trouvé');
  M.noter('x', 'a'); M.noter('x', 'c'); ok(M.fini(t) && M.suivante(t, 0, 1) === -1, 'tableau terminé');
  M.d = null; M.lire(); ok(M.compte(t) === 3, 'relue après rechargement'); M.recommencer('x'); ok(M.compte(t) === 0, 'recommencer efface');
  boite.set('cherche.v1', '{oups'); ok(M.lire().v === 1, 'mémoire abîmée : on repart vide');
  for (let k = 0; k < 9; k++) M.monter('x', 'a'); ok(M.niveau('x', 'a') === 4, 'quatre degrés d’indice, pas plus');
}

// sons : aucun échantillon impossible ni saturé
for (const [nom, r] of Object.entries(CT.RECETTES)) {
  const taux = 48000, d = new Float32Array(Math.round(r.duree * taux)); let g = 1;
  r.calcul([d], taux, 0, { alea: () => ((g = (g * 48271) % 2147483647) / 2147483647) });
  let crete = 0, fini = true; for (const v of d) { if (!Number.isFinite(v)) fini = false; crete = Math.max(crete, Math.abs(v)); }
  ok(fini && crete > 0.05 && crete < 0.99, 'son ' + nom + ' : crête ' + crete.toFixed(2));
}

{ // le zoom se borne d'après l'image d'origine
  const c = CT.camera(); c.image(3344, 1882, 1672); c.regler({ x: 84, y: 10, l: 638, h: 284 });
  ok(Math.abs(c.smax * 2 - 2) < 1e-9 && c.smax / c.smin > 6, 'téléphone : jusqu’à ' + (c.smax / c.smin).toFixed(1) + ' fois la vue entière');
  c.regler({ x: 84, y: 10, l: 1100, h: 690 }); ok(c.smax / c.smin >= 3 && c.smax * 3344 / 1672 <= 2.05, 'tablette : ' + (c.smax / c.smin).toFixed(1) + ' fois');
}

// données livrées : chaque forme se touche en son centre, sans désigner deux réponses
for (const t of CT.tableaux()) {
  ok([t.img, t.vig, t.mini || t.vig].every((f) => fs.existsSync(path.join(ICI, f))), t.id + ' : images présentes');
  const formes = t.devinettes.map((d) => CT.formeImage(d, t.l, t.h));
  formes.forEach((f, i) => {
    const b = CT.geo.boite(f); ok(b.l > 4 && b.h > 4 && b.l < t.l * 0.6 && b.h < t.h * 0.7, t.id + ' n° ' + (i + 1) + ' : taille plausible');
    formes.forEach((g2, j) => { if (j > i) { const a = CT.geo.centre(f), c = CT.geo.centre(g2); if (CT.geo.dedans(g2, a[0], a[1]) && CT.geo.dedans(f, c[0], c[1])) console.warn('  ! ' + t.id + ' : les réponses ' + (i + 1) + ' et ' + (j + 1) + ' se recouvrent'); } });
  });
}
{ // les petites cibles : combien font moins de 24 px en vue entière sur un téléphone, et restent-elles prenables à 18 px de leur bord ?
  let petites = 0, coincees = 0;
  for (const t of CT.tableaux()) {
    const formes = t.devinettes.map((d) => CT.formeImage(d, t.l, t.h)), ech = Math.min(638 / t.l, 284 / t.h);
    formes.forEach((f, i) => {
      const b = CT.geo.boite(f); if (Math.min(b.l, b.h) * ech >= 24) return;
      petites++;
      let libres = 0;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI, r = Math.max(b.l, b.h) / 2 + 8 / ech; if (CT.geo.touche(formes, i, b.cx + r * Math.cos(a), b.cy + r * Math.sin(a), ech, 1)) libres++; }
      if (!libres) coincees++;
    });
  }
  console.log('cibles de moins de 24 px en vue entière (844×390) : ' + petites + ' ; sans aucune marge libre autour : ' + coincees);
}
console.log((n - ko) + ' / ' + n + ' essais réussis (' + CT.tableaux().length + ' tableaux dans ct-donnees.js)');
process.exit(ko ? 1 : 0);

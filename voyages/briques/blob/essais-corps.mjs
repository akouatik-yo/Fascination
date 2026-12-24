/* Le Blob · essais du corps, dans Node : node essais-corps.mjs [nb de graines du labyrinthe] */
import { createRequire } from 'node:module';
const BL = createRequire(import.meta.url)('./bl-corps.js');
const NB = +(process.argv[2] || 20); const DEC = +(process.env.DECALE || 0); let rates = 0;
const dit = (ok, t) => { if (!ok) rates++; console.log((ok ? 'ok    ' : 'RATE  ') + t); };

/* Plus court chemin le long des veines (résistance = longueur / conductance) entre deux flocons. */
function route(c, a, b) {
  const S = c.maille, E = c.etat, n = S.n, d = new Float64Array(n).fill(Infinity), av = new Int32Array(n).fill(-1), fini = new Uint8Array(n), but = new Set(b.points), tas = a.points.filter((i) => E.occ[i]); tas.forEach((i) => { d[i] = 0; });
  while (tas.length) { let k = 0; for (let u = 1; u < tas.length; u++) if (d[tas[u]] < d[tas[k]]) k = u; const i = tas.splice(k, 1)[0]; if (fini[i]) continue; fini[i] = 1; if (but.has(i)) { const ch = []; for (let j = i; j >= 0; j = av[j]) ch.push([S.x[j], S.z[j]]); return { r: d[i], ch }; }
    for (let q = S.deb[i]; q < S.deb[i + 1]; q++) { const j = S.vois[q], e = S.ar[q]; if (!E.occ[j] || fini[j]) continue; const v = d[i] + 1 / (E.D[e] + 0.02); if (v < d[j]) { d[j] = v; av[j] = i; tas.push(j); } } }
  return null;
}

/* 1. Labyrinthe à deux routes. « plein » : le corps occupe tout le dédale puis on pose les flocons (Nakagaki 2000) ;
 * « explore » : il part d'un flocon et doit découvrir l'autre. Un coup sur deux, le plan est retourné. */
function labyrinthe(g, plein, duree) {
  const s = g % 2 ? 1 : -1, murs = [{ x: 0, z: 1.75 * s, l: 9.4, p: 4.3 }, { x: 0, z: -4.9 * s, l: 18, p: 4.6 }, { x: -8.6, z: 0, l: 1.2, p: 15 }, { x: 8.6, z: 0, l: 1.2, p: 15 }, { x: 0, z: 6.7 * s, l: 18, p: 1.2 }];
  const c = BL.corps({ graine: 100 + g, monde: { l: 18, p: 14, murs, flocons: [{ id: 'A', x: -6.4, z: 0.4 * s, r: 0.6, eternel: true }, { id: 'B', x: 6.4, z: 0.4 * s, r: 0.6, eternel: true }] }, fragments: plein ? [{ x: 0, z: 0, r: 14, e: 0.42 }] : [{ x: -6.4, z: 0.4 * s, r: 1.9 }], reglages: JSON.parse(process.env.REGLAGES || '{}') });
  let relie = 0; c.surEvenement((e) => { if (e.type === 'relie' && !relie) relie = e.t; }); c.avancer(duree);
  const r = route(c, c.flocons[0], c.flocons[1]); let court = false, longue = 0; if (r) { const mil = r.ch.filter((p) => Math.abs(p[0]) < 2); court = mil.length > 0 && mil.every((p) => p[1] * s < 0); }
  for (let i = 0; i < c.maille.n; i++) if (c.etat.occ[i] && Math.abs(c.maille.x[i]) < 0.3 && c.maille.z[i] * s > 3) longue++;
  if (process.env.DETAIL) console.log('  graine', 100 + g, plein ? 'plein  ' : 'explore', 'relie à', relie.toFixed(0), 's ·', r ? (court ? 'court' : 'LONG') : 'pas relié', '· points vivants sur la longue route :', longue);
  return { court, longue };
}
for (const plein of [true, false]) { if (process.env.SEUL === 'reste') continue; if (process.env.SEUL && (process.env.SEUL === 'plein') !== plein) continue; let bons = 0, ab = 0; const t0 = performance.now(), duree = plein ? 420 : 480; for (let g = 1 + DEC; g <= NB + DEC; g++) { const r = labyrinthe(g, plein, duree); if (r.court) bons++; if (!r.longue) ab++; }
  dit(bons >= NB * 0.9, `labyrinthe à deux routes (environ 14 contre 22 cm), ${plein ? 'corps partout au départ' : 'départ d’un seul flocon'} : le court chemin ${bons} fois sur ${NB} après ${duree} s ; longue route vidée ${ab} fois ; ${((performance.now() - t0) / 1000).toFixed(0)} s de calcul`); }
if (process.env.SEUL && process.env.SEUL !== 'reste') process.exit(0);
const monde = () => ({ l: 32, p: 20, flocons: [[7, 1.5, .75], [4.5, -6, .6], [-2, -7, .7], [-8.5, -5, .55], [-11, 1.5, .8], [-6, 6.5, .6], [1.5, 7, .65]].map((f) => ({ x: f[0], z: f[1], r: f[2] })) });
const neuf = (g) => BL.corps({ graine: g, monde: monde(), fragments: [{ x: -1, z: 0, r: 2.4 }] });
const empreinte = (c) => { let h = 7; for (const t of [c.etat.m, c.etat.D, c.etat.phi]) { const u = new Uint32Array(t.buffer); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; } return h; };
/* 2. Matière conservée, avec coupures, sel, lampe et fragment. 3. Même graine, même histoire. 4. Photo et reprise. */
{
  const jouer = (c, pas) => { let ph = null, k = 0; for (; c.t < 240 - 1e-6; k++) { c.pas(pas); const s = Math.floor(c.t + 1e-6); if (s !== c.derniere) { c.derniere = s; if (s === 70) c.couper(-1, -4, 3, 0); if (s === 90) c.saler([[-9, -2], [-9, 4]]); if (s === 110) c.eclairer(5, 0, 2); if (s === 130) c.fragment(12, -7, 1); if (s === 150) { c.eclairer(0, 0, 0); ph = c.photo(); } } } c.ph = ph; return c; };
  const a = jouer(neuf(3), 1 / 30), b = jouer(neuf(3), 1 / 30), d = jouer(neuf(3), 1 / 15), z = neuf(4); z.avancer(60);
  const ec = Math.abs(a.masseTotale() - a.attendu()) / a.attendu() * 100;
  dit(ec < 2, `matière conservée hors repas après 240 s et cinq gestes : écart ${ec.toExponential(1)} %  (départ ${a.bilan.depart.toFixed(0)}, apporté ${a.bilan.apporte.toFixed(0)}, mangé ${a.bilan.mange.toFixed(0)}, dépensé ${a.bilan.respire.toFixed(0)}, perdu ${a.bilan.perdu.toFixed(1)})`);
  dit(empreinte(a) === empreinte(b), 'même graine, mêmes gestes : même histoire au bit près');
  const y = neuf(3); y.avancer(60); dit(empreinte(y) !== empreinte(z), 'autre graine : autre histoire');
  dit(empreinte(a) === empreinte(d), 'images de 33 ms ou de 66 ms : même histoire');
  const r = neuf(3); r.reprendre(a.ph); const u = neuf(3); u.reprendre(a.ph); r.avancer(30); u.avancer(30); dit(empreinte(r) === empreinte(u) && Math.abs(r.t - 180) < 0.1, 'photo reprise deux fois : même suite');
}
/* 5. Inversions du courant dans un tube suivi. 6. Coût. */
{
  const c = neuf(3); c.avancer(100); let e0 = -1, dm = 0, pic = 0; const t = [], suivi = []; let ms = 0, pire = 0, nb = 0;
  c.rythmeChamps = 0; for (let k = 0; k < 30 * 200; k++) { const a = performance.now(); c.avancer(1 / 30); const d = performance.now() - a; ms += d; nb++; if (d > pire) pire = d; if (k % 15) continue; if (e0 < 0 || c.etat.D[e0] < 1) { dm = 0; e0 = -1; c.etat.D.forEach((v, i) => { if (v > dm) { dm = v; e0 = i; } }); suivi.length = 0; pic = 0; } const v0 = c.etat.vu[e0]; pic = Math.max(pic * 0.995, Math.abs(v0)); const s = Math.abs(v0) > 0.15 * pic ? Math.sign(v0) : 0;   // un sens ne compte que s'il est franc : 15 % du plus fort courant récent
    if (suivi.length && s && s !== suivi[suivi.length - 1].s) { if (suivi.length > 1) t.push(c.t - suivi[suivi.length - 1].t); suivi.push({ s, t: c.t }); } else if (!suivi.length && s) suivi.push({ s, t: c.t }); }
  const moy = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
  dit(t.length >= 2 && moy > 18 && moy < 42, `le courant montré s'inverse : ${t.length} intervalles suivis dans le plus gros tube, ${t.map((v) => v.toFixed(0)).join(', ')} s, moyenne ${moy.toFixed(0)} s`);
  dit(ms / nb / 2 < 4, `pas de simulation (1/30 s, corps relié à plusieurs flocons) : ${(ms / nb).toFixed(2)} ms en moyenne, ${pire.toFixed(1)} ms au pire (${c.maille.n} points, ${c.etatCourt().points} vivants), soit ${(ms / nb / 2).toFixed(2)} ms par image à 60 images/s`);
}
/* 7. Le sel arrête, la coupure sépare puis le corps réagit. */
{
  const c = BL.corps({ graine: 9, monde: { l: 20, p: 10, flocons: [{ x: 6, z: 0, r: .7 }] }, fragments: [{ x: -6, z: 0, r: 1.8 }] }); c.saler([[0, -5], [0, 5]], 0.5); c.avancer(150);
  let passe = 0; for (let i = 0; i < c.maille.n; i++) if (c.etat.occ[i] && c.maille.x[i] > 1) passe++; dit(passe === 0, 'une barrière de sel n’est pas franchie en 150 s (' + passe + ' points de l’autre côté)');
  c.gommer(0, 0, 3); c.avancer(150); passe = 0; for (let i = 0; i < c.maille.n; i++) if (c.etat.occ[i] && c.maille.x[i] > 1) passe++; dit(passe > 20, 'gommée, elle est franchie (' + passe + ' points)');
}
/* 8. Pas d'emballement au moment où deux flocons se relient : la part de matière dans les veines reste raisonnable. */
{
  let pire = 0, reliees = 0; for (const g of [3, 6, 8, 11]) { const c = neuf(g); c.rythmeChamps = 0; let n = 0; c.surEvenement((e) => { if (e.type === 'relie') n = 1; }); for (let k = 0; k < 15; k++) { c.avancer(10); let v = 0; for (const d of c.etat.D) v += Math.sqrt(d) * 0.1; if (c.t > 60) pire = Math.max(pire, v / c.masseTotale()); } reliees += n; }
  dit(pire < 0.6 && reliees > 0, `veines : au plus ${(pire * 100).toFixed(0)} % de la matière sur 4 graines et 150 s (${reliees} avec flocons reliés)`);
}
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout est bon'); process.exit(rates ? 1 : 0);

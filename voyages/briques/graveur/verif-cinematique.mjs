/* Vérifie la cinématique des machines contre des calculs indépendants.   node verif-cinematique.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
vm.runInThisContext(readFileSync(new URL('./gv-cinematique.js', import.meta.url), 'utf8'));
const C = globalThis.GV.cine, T = C.TAU, M = C.MONTAGE; let ok = 0, ko = 0;
const dit = (nom, bon, val) => { bon ? ok++ : ko++; console.log((bon ? '  ok   ' : 'ÉCHEC  ') + nom + (val !== undefined ? '  [' + val + ']' : '')); };
const e = (x) => x.toExponential(1), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pareils = (a, b) => a.length === b.length && a.every((u, i) => u === b[i]);

console.log('— pendules');
{ // un oscillateur contre une intégration numérique (RK4) de x'' + 2dx' + w0²x = 0
  const o = { f: .55, d: .02, x: 40, v: 90, t: 0, bloque: false }, k = (T * o.f) ** 2, f = (x, v) => -2 * o.d * v - k * x, h = 1e-3; let x = o.x, v = o.v, pire = 0, n = 0, av = 1;
  for (let i = 1; i <= 60000; i++) { const a1 = f(x, v), a2 = f(x + v * h / 2, v + a1 * h / 2), a3 = f(x + (v + a1 * h / 2) * h / 2, v + a2 * h / 2), a4 = f(x + (v + a2 * h / 2) * h, v + a3 * h); x += h * (v + h * (a1 + a2 + a3) / 6); v += h * (a1 + 2 * a2 + 2 * a3 + a4) / 6; const s = C.osciller(o, i * h); pire = Math.max(pire, Math.abs(s[0] - x), Math.abs(s[1] - v) / 5); if (av < 0 && s[0] >= 0) n++; av = s[0]; }
  dit('un axe = équation du pendule amorti, 60 s', pire < 1e-6, e(pire) + ' mm'); dit('fréquence comptée', Math.abs(n / 60 - .55) < .017, (n / 60).toFixed(3) + ' Hz');
  dit('longueur ↔ fréquence', Math.abs(C.frequenceDe(C.longueurDe(.55)) - .55) < 1e-12, C.longueurDe(.55).toFixed(0) + ' mm à 0,55 Hz');
}
{ const p = C.defaut('pendules'), m = C.pendules.creer(p); let q = 0, ec = 0, z = 0, lv = 0, r;
  for (let t = 0; t < 180; t += .013) { r = C.pendules.lire(m, t, r); q = Math.max(q, Math.abs(Math.hypot(r.plume[0] - (M.A[0] + r.x[0]), r.plume[1] - M.A[1]) - M.bielleX), Math.abs(Math.hypot(r.plume[0] - M.B[0], r.plume[1] - (M.B[1] + r.x[1])) - M.bielleY)); ec = Math.max(ec, Math.hypot(r.plume[0] - r.x[0], r.plume[1] - r.x[1]));
    z = Math.max(z, dist(C.versAtelier(r.papier[0], r.papier[1], r.angle), r.plume)); const px = M.levier * Math.sin(r.angle), py = -M.levier * Math.cos(r.angle); lv = Math.max(lv, Math.abs(Math.hypot(px - M.C[0] - r.x[2], py - M.C[1]) - M.bielleP)); }
  dit('les deux bielles gardent leur longueur', q < 1e-9, e(q) + ' mm'); dit('la bielle du plateau aussi', lv < 1e-9, e(lv) + ' mm'); dit('écart à la composition idéale (x, y)', ec < 14, ec.toFixed(1) + ' mm au plus'); dit('le trait reste solidaire de la feuille tournée', z < 1e-9, e(z));
  const s = C.tracer('pendules', { f: [.5, .5, .5], a: [0, 0, 60], p: [0, 0, 0], d: [0, 0, 0], plateau: true, gestes: [{ t: 0, axe: 0, type: 'tenir', x: 60 }] }, { duree: 5 }); const R0 = Math.hypot(s[0], s[1]); let d = 0; for (let i = 0; i < s.length; i += 4) d = Math.max(d, Math.abs(Math.hypot(s[i], s[i + 1]) - R0)); dit('pointe immobile, feuille tournante : un arc parfait', d < 1e-4 && R0 > 55, e(d) + ' mm');
}
{ // gestes, tels que les mains les font
  const p = C.defaut('pendules'), m = C.pendules.creer(p), L = (t) => { const r = C.pendules.lire(m, t); return { x: r.x, v: r.v }; }, G = (g) => C.pendules.geste(m, g, true); let r = L(7.3); const a = r;
  G({ t: 7.3, axe: 0, type: 'pousser', v: 120 }); r = L(7.3); dit('impulsion : position continue, vitesse augmentée', Math.abs(r.x[0] - a.x[0]) < 1e-9 && Math.abs(r.v[0] - a.v[0] - 120) < 1e-9);
  const b = L(9).x[0]; G({ t: 9, axe: 0, type: 'bloquer' }); let mv = 0; for (let t = 9; t < 14; t += .1) mv = Math.max(mv, Math.abs(L(t).x[0] - b)); dit('axe bloqué : immobile là où il était', mv === 0 && Math.abs(b) > 1);
  G({ t: 14, axe: 0, type: 'liberer' }); r = L(14); dit('libéré : repart de là, sans vitesse', Math.abs(r.x[0] - b) < 1e-9 && r.v[0] === 0 && Math.abs(L(14.5).x[0] - b) > 1);
  a.t = L(16); G({ t: 16, axe: 0, type: 'accorder', f: 1.1 }); r = L(16); dit('poids glissé sur sa tige : ni saut ni à-coup', Math.abs(r.x[0] - a.t.x[0]) < 1e-9 && Math.abs(r.v[0] - a.t.v[0]) < 1e-9);
  dit('les autres axes n’ont rien senti', Math.abs(L(20).x[1] - C.pendules.lire(C.pendules.creer(p), 20).x[1]) < 1e-9);
}
{ // en direct (gestes ajoutés pendant le tracé) puis rejoué d'un seul coup : les mêmes points, au bit près
  const p = C.defaut('pendules'), m = C.pendules.creer(p), f = C.flux('pendules', p, { etat: m, duree: 40 }), morceaux = []; let t = 0, tenu = false;
  while (t < 40) { t = Math.min(40, t + .011 + .03 * ((t * 7.31) % 1));
    if (t > 5 && t < 9) { m.gestes.push(tenu ? { t, axe: 0, type: 'mener', x: 60 * Math.sin(t * 1.3) } : { t, axe: 0, type: 'tenir' }); tenu = true; } else if (tenu) { m.gestes.push({ t, axe: 0, type: 'lacher', x: -80, v: 0 }); tenu = false; }
    if (t > 20 && !m.a) { m.a = 1; m.gestes.push({ t, type: 'plume', leve: true }); } if (t > 22 && m.a === 1) { m.a = 2; m.gestes.push({ t, type: 'plume', leve: false }); }
    morceaux.push(...f.avancer(t)); }
  const q = JSON.parse(JSON.stringify({ ...p, gestes: m.gestes })), s = C.tracer('pendules', q, { duree: 40 }); dit('rejeu = direct, gestes compris', pareils(Float32Array.from(morceaux), s), s.length / 4 + ' points, ' + m.gestes.length + ' gestes');
  let saut = 0; for (let i = 4; i < s.length; i += 4) if (s[i + 2] && s[i - 2]) saut = Math.max(saut, Math.hypot(s[i] - s[i - 4], s[i + 1] - s[i - 3])); dit('aucune téléportation', saut < 40, saut.toFixed(1) + ' mm');
}
{ const P = (k) => ({ f: [.5, .75 * k, .5], a: [70, 70, 0], p: [.4, 0, 0], d: [0, 0, 0], plateau: false }), d = (k) => { const m = C.pendules.creer(P(k)), u = C.pendules.lire(m, 1).papier.slice(); return dist(u, C.pendules.lire(m, 5).papier); };
  dit('2:3 accordé, sans frottement : refermé', d(1) < 1e-9, e(d(1)) + ' mm'); dit('désaccordé de 1 % : il ne se referme pas', d(1.01) > 1, d(1.01).toFixed(1) + ' mm'); }

console.log('— compas');
{ let g = 0, f = 0, u = 0, t2 = 0, n = 0, br = 0; const cas = [], per = (p) => p.r / C.pgcd(p.R, p.r);
  for (const dehors of [false, true]) for (const R of C.COFFRET.anneaux) for (const r of C.COFFRET.roues) for (const train of [null, { a: 24, b: 60, inverse: true }, { a: 35, b: 48 }]) cas.push({ ...C.defaut('compas'), dehors, R, r, trou: .7, angleTrou: .3, depart: 2 / R, train });
  for (const p of cas) { if (!C.compas.valide(p)) continue; n++; const h = 1e-6, a = C.compas.lire(p, .37), b = C.compas.lire(p, .37 + h);
    // vitesse du point de la roue situé au contact : celle du centre + rotation × bras ; elle doit être nulle
    const w = (b.angleRoue - a.angleRoue) / h, vx = (b.centre[0] - a.centre[0]) / h, vy = (b.centre[1] - a.centre[1]) / h, rx = a.contact[0] - a.centre[0], ry = a.contact[1] - a.centre[1]; g = Math.max(g, Math.hypot(vx - w * ry, vy + w * rx) / Math.hypot(vx, vy), Math.abs(Math.hypot(rx, ry) - C.rayon(p.r)));
    const F = C.compas.fermeture(p), P = (s) => C.compas.lire(p, s).papier.slice(); f = Math.max(f, dist(P(.11), P(.11 + F.tours))); if (!p.train && F.tours !== per(p)) u++; if (F.tours > 60) continue;
    for (let k = 2; k <= 7; k++) if (Math.max(...[.11, .43, .77].map((s) => dist(P(s), P(s + F.tours / k)))) < 1e-3) t2++;
    if (!p.train) { let m = 0, N = Math.round(F.tours * 720), D = (i) => Math.hypot(...P(i * F.tours / N)); for (let i = 0; i < N; i++) if (D(i) > D(i - 1) && D(i) >= D(i + 1)) m++; if (m !== F.branches) br++; } }
  dit('roulement sans glissement, ' + n + ' montages', g < 1e-4, e(g)); dit('fermeture annoncée = fermeture vraie', f < 1e-6, e(f) + ' mm'); dit('sans train : r / pgcd(R, r) tours', u === 0); dit('aucune période plus courte', t2 === 0, t2); dit('nombre de branches compté sur la courbe', br === 0, br);
  const D = C.defaut('compas'), F = C.compas.fermeture(D); dit('105 et 63 : 3 tours, 5 branches', F.tours === 3 && F.branches === 5); dit('plume au centre : 1 tour', C.compas.fermeture({ ...D, trou: 0 }).tours === 1);
}
console.log('— petit train');
{ const p = C.defaut('train'); p.c = 40; let q = 0; const F = C.train.fermeture(p); for (let t = 0; t < F.tours; t += .01) { const s = C.train.lire(p, t); if (!s.valide) q = 9; q = Math.max(q, Math.abs(dist(s.plume, s.ma) - p.la), Math.abs(dist(s.plume, s.mb) - p.lb)); }
  dit('bielles constantes, montage valide', q < 1e-9 && C.train.valide(p), e(q)); dit('refermé en ' + F.tours + ' tours', dist(C.train.lire(p, .2).papier.slice(), C.train.lire(p, .2 + F.tours).papier) < 1e-9);
  const h = 1e-6, a = C.train.lire(p, .3), b = C.train.lire(p, .3 + h), wa = (b.angleA - a.angleA) / h, wb = (b.angleB - a.angleB) / h; dit('dents : même vitesse au contact, sens contraires', Math.abs(wa * p.a + wb * p.b) < 1e-3 && wa * wb < 0, (wa / wb).toFixed(3)); }
console.log('— deux fils');
{ const p = C.defaut('fils'), F = C.fils; let q = 0, n = 0; for (let i = 0; i < 4000; i++) { const x = -110 + 220 * ((i * .618034) % 1), y = -110 + 220 * ((i * .754878) % 1), l = F.longueurs(p, x, y); q = Math.max(q, dist(F.position(p, l), [x, y])); const t = F.tensions(p, x, y), u = l.map((L, j) => [(p.G[j][0] - x) / L, (p.G[j][1] - y) / L]); n = Math.max(n, Math.abs(t[0] * u[0][0] + t[1] * u[1][0]), Math.abs(t[0] * u[0][1] + t[1] * u[1][1] - 1)); }
  dit('pointe ↔ longueurs', q < 1e-6, e(q)); dit('tensions : équilibre avec le poids', n < 1e-9, e(n)); dit('longueurs impossibles refusées', F.position(p, [100, 100]) === null);
  let l = F.longueurs(p, 20, 0), saut = 0, tenu = 0, dehors = 0, s = 7; const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) { const b = i > 1500, avant = F.position(p, l), fige = l[0], r = F.avancer(p, l, [l[0] + (al() - .5) * 30, l[1] + (al() - .5) * 30], [b, false]); saut = Math.max(saut, dist(r.plume, avant)); if (b && r.l[0] !== fige) tenu++; if (!F.permis(p, r.plume[0], r.plume[1])) dehors++; l = r.l; }
  dit('3 000 gestes au hasard : jamais hors du domaine', dehors === 0); dit('jamais téléportée', saut < 60, saut.toFixed(1) + ' mm au plus pour 15 mm de corde'); dit('corde bloquée : longueur inchangée', tenu === 0);
  const g = []; for (let i = 0; i <= 300; i++) { const a = i / 300 * T; g.push({ t: i / 60, l: F.longueurs(p, 60 * Math.cos(a), 40 * Math.sin(2 * a)) }); } const c = C.mesurer(C.tracer('fils', { ...p, gestes: g })).cadre; dit('rejeu d’un huit enregistré', Math.abs(c[2] - 60) < .05 && Math.abs(c[3] - 40) < .05, c.map((x) => x.toFixed(1)).join(' ')); }

console.log('— points');
for (const m of ['pendules', 'compas', 'train']) {
  const t0 = performance.now(), s = C.tracer(m), ms = performance.now() - t0; let L = 0, an = 0, cr = 0;
  for (let i = 4; i < s.length; i += 4) { if (s[i + 3] < s[i - 1]) cr++; const a = s[i] - s[i - 4], b = s[i + 1] - s[i - 3], l = Math.hypot(a, b); L = Math.max(L, l); if (i > 4) { const c = s[i - 4] - s[i - 8], d = s[i - 3] - s[i - 7], q = Math.hypot(c, d); if (l > .3 && q > .3) an = Math.max(an, Math.acos(Math.min(1, (a * c + b * d) / l / q)) * 180 / Math.PI); } }
  dit(m + ' : segments ≤ 2 mm, virages ≤ 7°, temps croissant', L <= 2 && cr === 0 && an < 7, `${s.length / 4} points, ${L.toFixed(2)} mm, ${an.toFixed(1)}°, ${ms.toFixed(0)} ms, ${(C.mesurer(s).longueur / 1000).toFixed(1)} m de trait`);
  const f = C.flux(m), v = new Float32Array(s.length); let n = 0, t = 0; while (!f.fini && t < 1e4) { t += .0167 + .05 * ((t * 7.3) % 1); const q = f.avancer(t); if (n + q.length <= v.length) v.set(q, n); n += q.length; } dit(m + ' : image par image = d’un seul coup', n === s.length && pareils(v, s));
}
{ // tous les réglages fournis tiennent la finesse annoncée
  vm.runInThisContext(readFileSync(new URL('./gv-reglages.js', import.meta.url), 'utf8')); let L = 0, n = 0, qui = '';
  for (const m of ['pendules', 'compas', 'train']) for (const r of globalThis.GV.reglages[m] || []) { n++; const s = C.tracer(m, r.parametres, { duree: Math.min(60, C.duree(m, r.parametres)) }); for (let i = 4; i < s.length; i += 4) { const l = Math.hypot(s[i] - s[i - 4], s[i + 1] - s[i - 3]); if (l > L) { L = l; qui = r.id; } } }
  dit(n + ' réglages fournis : segments ≤ 2 mm', L <= 2, L.toFixed(2) + ' mm (' + qui + ')'); }
console.log(`\n${ok} vérifications bonnes, ${ko} en échec`); process.exit(ko ? 1 : 0);

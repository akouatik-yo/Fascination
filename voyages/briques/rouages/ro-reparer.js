/* Le Temps des rouages — réparer : douze mécanismes en panne sur l'établi, du plus évident au plus retors.
   Rien n'est jugé sur la pièce posée : une copie du montage est mise en marche et c'est son RÉSULTAT qu'on mesure. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
(function () {
const PI = Math.PI, T = 2 * PI, E = RO.etabli, C = E.calcul;
const R = (RO.reparer = RO.reparer || {});
const copie = (o) => JSON.parse(JSON.stringify(o));
const mod = (x, n) => ((x % n) + n) % n;
const m = (f) => () => C.montage(f);
const F = { fixe: 1 }, V = 0.8;                                   // V : la vitesse de la petite pendule témoin
const temoin = (n, x, y, v) => { n('manivelle', { x, y, v, s: -1, fixe: 1, temoin: 1 }); n('aiguille', { x, y, c: 1, fixe: 1, temoin: 1 }); };
const cibles = (et) => et.p.filter((p) => p.cible);
const tourne = (et, min, max, secs, arret) => { const ids = cibles(et).map((p) => p.i); if (!ids.length) return false; const M = C.mesurer(et, ids, secs || 9); return ids.every((i) => !M[i].bloque && Math.abs(M[i].w) >= min && Math.abs(M[i].w) <= max && M[i].arret < (arret === undefined ? 0.035 : arret)); };

/* les cames de la panne 10 : une bosse pour l'oiseau, une chute pour le marteau */
const BOSSE = C.came((t) => 30 + 26 * Math.pow(Math.max(0, Math.cos(T * t)), 3));
const CHUTE = C.came((t) => 30 + 28 * Math.pow(mod(t, 1), 2));

R.PANNES = [
  { nom: 'Le coucou muet', traces: [{ x: -90, y: -30, r: 50, c: 0 }], dit: 'La manivelle tourne, l’oiseau ne sort plus.', reserve: [{ t: 'roue', n: 24 }, { t: 'roue', n: 40 }, { t: 'roue', n: 12 }],
    f: m((n) => { n('roue', { x: -170, y: -30, n: 16, ...F }); n('manivelle', { x: -170, y: -30, c: 1, ...F }); n('roue', { x: 22, y: -30, n: 32, ...F }); n('coucou', { x: 22, y: -30, c: 2, cible: 1, ...F }); }),
    juge: (et) => tourne(et, 0.2, 9) },
  { nom: 'Le moulin arrêté', dit: 'Plus un souffle dans le ressort.', reserve: [{ t: 'poids', ch: 16 }],
    f: m((n) => { n('roue', { x: -120, y: -20, n: 48, ...F }); n('ressort', { x: -120, y: -20, c: 1, ch: 0, ...F }); n('roue', { x: 24, y: -20, n: 24, ...F }); n('moulin', { x: 24, y: -20, c: 2, cible: 1, ...F }); }),
    juge: (et) => tourne(et, 1, 12, 10) },
  { nom: 'Le papillon retenu', dit: 'Le cliquet ne veut rien savoir.', reserve: [],
    f: m((n) => { const a = n('roue', { x: -190, y: -20, n: 20, ...F }); n('poids', { x: -190, y: -20, c: 1, ch: 20, s: -1, ...F }); const b = n('roue', { x: -30, y: -20, n: 24, ...F }); n('cliquet', { x: -30, y: -20, c: 1, s: 1, ...F }); n('roue', { x: 66, y: -20, n: 24, ...F }); n('papillon', { x: 66, y: -20, c: 2, cible: 1, ...F }); n('courroie', { a: a.i, b: b.i, ...F }); }),
    juge: (et) => tourne(et, 0.3, 9) },
  { nom: 'La boîte qui hoquette', dit: 'La musique saute à chaque tour.', reserve: [{ t: 'roue', n: 32 }, { t: 'roue', n: 24 }, { t: 'roue', n: 40 }],
    f: m((n) => { n('roue', { x: -130, y: -30, n: 32, casse: 1 }); n('manivelle', { x: -130, y: -30, c: 1, ...F }); n('roue', { x: -2, y: -30, n: 32 }); n('musique', { x: -2, y: -30, c: 2, cible: 1, ...F }); }),
    juge: (et) => tourne(et, 0.5, 4) },
  { nom: 'L’aile bloquée', dit: 'La bielle n’arrive pas au bout de son tour.', reserve: [{ t: 'bielle', l: 150, rp: 40 }],
    f: m((n) => { const a = n('roue', { x: -130, y: -90, n: 40, ...F }); n('manivelle', { x: -130, y: -90, c: 1, ...F }); const L = n('levier', { x: 20, y: -90, c: 2, l: 130, a: 0, bout: 'papillon', cible: 1, ...F }); n('bielle', { a: a.i, b: L.i, l: 100, rp: 40 }); }),
    juge: (et) => { const c = cibles(et)[0]; if (!c) return false; const M = C.mesurer(et, [c.i], 9), q = M[c.i]; return q.amp[1] - q.amp[0] > 0.3 && q.arret < 0.1 && !M.sim.comps.some((k) => k.cale || k.bloque); } },
  { nom: 'La musique pressée', dit: 'Elle doit tourner comme la petite aiguille témoin.', reserve: [{ t: 'roue', n: 16 }, { t: 'roue', n: 32 }, { t: 'roue', n: 48 }, { t: 'roue', n: 12 }],
    f: m((n) => { n('roue', { x: -170, y: -50, n: 24 }); n('manivelle', { x: -170, y: -50, c: 1, v: 1.6, ...F }); n('roue', { x: -74, y: -50, n: 24 }); n('musique', { x: -74, y: -50, c: 2, cible: 1 }); temoin(n, 110, 40, V); }),
    juge: (et) => tourne(et, V * 0.97, V * 1.03, 9) },
  { nom: 'Les roues interverties', dit: 'L’aiguille galope. La témoin marche juste.', reserve: [{ t: 'courroie', ra: 24, rb: 48 }],
    f: m((n) => { n('roue', { x: -150, y: -50, n: 48 }); n('manivelle', { x: -150, y: -50, c: 1, v: 1.6, ...F }); n('roue', { x: -6, y: -50, n: 24 }); n('aiguille', { x: -6, y: -50, c: 2, cible: 1, ...F }); temoin(n, 176, 30, V); }),
    juge: (et) => tourne(et, V * 0.97, V * 1.03, 9) },
  { nom: 'L’heure à rebours', dit: 'L’aiguille doit tourner dans le bon sens.', reserve: [{ t: 'roue', n: 16, qte: 2 }, { t: 'courroie' }],
    f: m((n) => { n('roue', { x: -140, y: -20, n: 24, ...F }); n('poids', { x: -140, y: -20, c: 1, ch: 20, s: 1, ...F }); n('roue', { x: -44, y: -20, n: 24 }); n('roue', { x: 52, y: -20, n: 24, ...F }); n('aiguille', { x: 52, y: -20, c: 2, cible: 1, fleche: 1, ...F }); }),
    juge: (et) => { const c = cibles(et)[0], M = C.mesurer(et, [c.i], 9); return !M[c.i].bloque && M[c.i].w < -0.3 && M[c.i].arret < 0.035; } },
  { nom: 'Les deux lumières', dit: 'Tout est coincé. Les deux doivent tourner.', reserve: [{ t: 'roue', n: 16 }],
    f: m((n) => { n('roue', { x: 0, y: -90, n: 24 }); n('manivelle', { x: 0, y: -90, c: 1, ...F }); n('roue', { x: -72, y: 6, n: 36 }); n('lanterne', { x: -72, y: 6, c: 2, cible: 1 }); n('roue', { x: 72, y: 6, n: 36 }); n('danseuse', { x: 72, y: 6, c: 2, cible: 1 }); }),
    juge: (et) => cibles(et).length === 2 && tourne(et, 0.3, 9) },
  { nom: 'Le marteau à contretemps', dit: 'Il doit frapper quand l’oiseau est tout en haut.', reserve: [],
    f: m((n, et) => { n('roue', { x: -130, y: -110, n: 32, ...F }); n('manivelle', { x: -130, y: -110, c: 2, v: 2.4, ...F }); n('came', { x: -130, y: -110, c: 1, r: BOSSE, ph: 0 }); n('roue', { x: -2, y: -110, n: 32, ...F }); n('came', { x: -2, y: -110, c: 3, r: CHUTE, ph: PI / 6 });
      const a = n('levier', { l: 130, bout: 'oiseau', cible: 1, ...F }); a.x = -268; a.y = -72; a.c = 1; a.a = -1.571; const b = n('levier', { l: 130, bout: 'marteau', ...F }); b.x = 136; b.y = -72; b.c = 3; b.a = 1.571; }),
    juge: (et) => { const s = C.creer(copie(et)), a = s.et.p.find((p) => p.t === 'levier' && p.bout === 'oiseau'), b = s.et.p.find((p) => p.t === 'levier' && p.bout === 'marteau'); if (!a || !b) return false; const hs = [], coups = [];
      for (let i = 0; i < 1200; i++) { s.pas(1 / 60); hs.push(s.levier(a.i).lift); for (const e of s.evts.splice(0)) if (e.g === 'coup' && e.i === b.i && i > 90) coups.push(i); }
      const lo = Math.min(...hs), hi = Math.max(...hs); return hi - lo > 0.12 && coups.length >= 2 && coups.every((i) => hs[i - 2] > lo + 0.72 * (hi - lo)); } },
  { nom: 'La pendule qui retarde', dit: 'Elle doit suivre la petite aiguille témoin.', reserve: [{ t: 'roue', n: 60 }, { t: 'roue', n: 12 }],
    f: m((n) => { n('ech', { x: -110, y: -30, ...F }); n('roue', { x: -110, y: -30, c: 1, n: 48 }); n('ressort', { x: -110, y: -30, c: 2, ch: 40, s: 1, ...F }); n('balancier', { x: -110, y: 54, L: 388, ...F }); n('roue', { x: 10, y: -30, c: 1, n: 12 }); n('aiguille', { x: 10, y: -30, c: 3, cible: 1 }); temoin(n, 170, -40, 4 * T / 30); }),
    juge: (et) => tourne(et, 4 * T / 30 * 0.965, 4 * T / 30 * 1.035, 32, 1) },
  { nom: 'Le manège emballé', traces: [{ x: -130, y: 24, r: 22, c: 3 }], dit: 'La danseuse tourne à en perdre la tête.', reserve: [{ t: 'ech' }, { t: 'balancier' }, { t: 'ailettes' }, { t: 'roue', n: 12 }, { t: 'roue', n: 48 }],
    f: m((n) => { n('roue', { x: -130, y: -60, n: 64, ...F }); n('ressort', { x: -130, y: -60, c: 1, ch: 40, ...F }); n('roue', { x: 30, y: -60, n: 16, ...F }); n('danseuse', { x: 30, y: -60, c: 3, cible: 1, ...F }); }),
    juge: (et) => tourne(et, 0.4, 3.2, 14, 1) }
];
R.neuf = (k) => { const et = R.PANNES[k].f(); if (R.PANNES[k].traces) et.traces = copie(R.PANNES[k].traces); return et; };
R.juger = (k, et) => { try { return !!R.PANNES[k].juge(et); } catch (e) { return false; } };
/* la réserve d'une panne, telle que le tiroir la montre */
R.reserve = (k, et) => R.PANNES[k].reserve.map((q, i) => Object.assign({ qte: 1, cle: 'r' + i }, q)).concat((et && et.rendus) || []);

if (!E.atelier) return;

/* ---------------------------------- les objets qu'on répare : de vrais petits objets, mécanisme débordant ----------------------------------
   Chacun est posé sur son arbre et ne bouge que par lui ; les roues qui dépassent sont de vraies roues engrenées (angles calculés dent à dent). */
const O = E.outils, FF = RO.formes, N = FF.FINIS, { mat, plaque, rond, poly, oval, vis, moyeu, dir, vers } = O;
const des = (r, dessin, pas) => ({ pas: pas || 3, r, dessin });
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const feuille = (M, x, y, g, l, z, fin) => { plaque(M, [poly(oval(x, y, l, l * 0.42, g, 18))], z, z + 2.5, 1, fin); const d = [Math.cos(g), Math.sin(g)]; FF.tube(M, [[x - d[0] * l, y - d[1] * l, z + 3], [x + d[0] * l * 0.8, y + d[1] * l * 0.8, z + 3]], 0.8, 5, false); };
/* un petit train de roues pris sur l'arbre du jouet : [nombre de dents, direction] */
const train = (c, p, n0, liste, dz) => { let avant = { x: p.x, y: p.y, n: n0, a: () => c.ang() }; liste.forEach(([n, g], k) => { const q = avant, d = 2 * (q.n + n), x = q.x + Math.cos(g) * d, y = q.y + Math.sin(g) * d;
    const a = () => { const ta = q.a(), ba = vers(x - q.x, y - q.y), bb = vers(q.x - x, q.y - y), ua = (ba - ta) * q.n / T; return bb - (0.5 - ua) * (T / n); };
    c.ajoute(c.id + 'e' + k, c.D.roue({ n }), (m) => c.R(m, x, y, c.z() - (dz === undefined ? 40 : dz), a()), p); c.ajoute(c.id + 'x' + k, des(14, (M, fin) => { mat(M, 'acier', 'trait'); FF.arbre(M, -16, 14, 4.5, fin); }), (m) => c.R(m, x, y, c.z() - (dz === undefined ? 40 : dz)), p); avant = { x, y, n, a }; }); };
const aiguillette = (l, w, m) => des(l + 8, (M, fin) => { mat(M, m || 'acier-bleui', 'poli'); plaque(M, [poly([[-w, -l * 0.22], [w, -l * 0.22], [w * 0.55, l * 0.7], [w * 1.7, l * 0.7], [0, l], [-w * 1.7, l * 0.7], [-w * 0.55, l * 0.7]])], 0, 2.4, 0.8, fin); moyeu(M, 2, 3.6, fin); });
const graduations = (M, x, y, r, fin) => { mat(M, 'encre', 'mat'); for (let k = 0; k < 12; k++) FF.vers(M, FF.tourne(T * k / 12, x, y), () => plaque(M, [rect(-1.3, r * (k % 3 ? 0.8 : 0.7), 1.3, r * 0.92)], -2, -1.2, 0, fin)); };

const ailes = (s) => des(96, (M, fin) => { const haut = [[0, 8], [18, 40], [46, 62], [72, 56], [76, 40], [62, 20], [36, 6], [4, 0]], bas = [[3, -2], [36, -4], [56, -18], [54, -40], [40, -54], [22, -46], [8, -24]], miroir = (P) => poly(P.map((q) => [s * q[0], q[1]]));
  mat(M, 'email-nuit', 'poli'); plaque(M, [miroir(haut)], -1.2, 1.2, 0.8, fin); plaque(M, [miroir(bas)], -1.6, 0.8, 0.8, fin); mat(M, 'or', 'poli'); for (const P of [haut, bas]) FF.tube(M, P.concat([P[0]]).map((q) => [s * q[0], q[1], 1.6]), 1.1, 6, false);
  for (const [x, y] of [[66, 52], [68, 36], [48, 48], [56, 24], [50, -26], [40, -46]]) FF.tube(M, [[s * 4, y > 0 ? 6 : -4, 1.8], [s * x * 0.6, y * 0.55 + (y > 0 ? 4 : -3), 2], [s * x * 0.92, y * 0.92, 1.8]], 0.55, 5, false);
  for (const [x, y, r] of [[58, 46, 7], [42, 30, 4], [42, -32, 6]]) { mat(M, 'or', 'poli'); plaque(M, [rond(s * x, y, r, 18)], 1.2, 2.6, 0.6, fin); mat(M, 'rubis', 'poli'); plaque(M, [rond(s * x, y, r * 0.5, 12)], 2.6, 3.6, 0.5, fin); } });
E.ailes = ailes;
E.jouets = {
  coucou: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(140, (M, fin) => { mat(M, 'noyer', 'trait'); plaque(M, [[[-56, -62], [56, -62], [56, 48], [0, 100], [-56, 48]], rect(-19, 34, 19, 72).reverse()], -18, -8, 3, fin); mat(M, 'encre', 'mat'); plaque(M, [rect(-22, 30, 22, 76)], -30, -27, 0, fin);
      for (const s of [1, -1]) { mat(M, 'noyer', 'trait'); plaque(M, [poly([[s * 76, 40], [s * 66, 32], [0, 96], [0, 112]])], -10, 3, 3, fin); mat(M, 'bronze', 'trait'); for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7, x = s * 70 * (1 - t), y = 40 + 68 * t; plaque(M, [poly([[x - 7, y + 3], [x + 7, y + 3], [x + 5, y - 9], [x, y - 13], [x - 5, y - 9]])], 3 + k * 0.5, 6 + k * 0.5, 1.2, fin); } }
      mat(M, 'bronze-vert', 'trait'); for (const s of [1, -1]) { feuille(M, s * 60, 34, s > 0 ? -0.9 : 4.04, 16, -6, fin); feuille(M, s * 62, 18, s > 0 ? -1.5 : 4.64, 13, -7, fin); feuille(M, s * 40, -40, s > 0 ? -0.5 : 3.64, 15, -7, fin); feuille(M, s * 42, -52, s > 0 ? 0.25 : 2.9, 13, -6, fin); feuille(M, s * 11, 90, s > 0 ? 0.5 : 2.64, 11, 2, fin); }
      mat(M, 'laiton', 'rond'); FF.boule(M, 0, 115, 0, 8, fin); FF.anneau(M, { p: [0, -8], r: 36, r2: 30, ep: 14 }, fin); mat(M, 'email-blanc', 'poli'); plaque(M, [rond(0, -8, 31, 48)], -9, -2, 1, fin); graduations(M, 0, -8, 31, fin);
      mat(M, 'laiton', 'trait'); plaque(M, [rect(-62, -70, 62, -60)], -18, -2, 3, fin); plaque(M, [rect(-22, 26, 22, 34)], -10, 6, 2, fin); }), (m) => c.R(m, p.x, p.y, z()), p);
    const sortie = () => Math.max(0, Math.sin(c.ang()));
    for (const s of [1, -1]) c.ajoute(c.id + 'v' + s, des(40, (M, fin) => { mat(M, 'laiton', 'satin'); plaque(M, [rect(Math.min(0, s * 19), 34, Math.max(0, s * 19), 72)], -1.5, 1.5, 1, fin); mat(M, 'noyer', 'trait'); plaque(M, [rect(s * 4 - 2, 40, s * 4 + 2, 66)], 1.5, 3, 0.5, fin); plaque(M, [rect(s * 12 - 2, 40, s * 12 + 2, 66)], 1.5, 3, 0.5, fin); }), (m) => c.Ry(m, p.x - s * 19, p.y, z() - 6, -s * (1.3 + 0.8 * sortie())), p);
    c.oiseau(null, () => ({ x: p.x + 2, y: p.y + 34, z: z() - 27 + 46 * sortie(), e: 0.55, v: 0.7 * Math.sin(c.ang() * 7) * sortie() }));
    c.ajoute(c.id + 'h', aiguillette(17, 3), (m) => c.R(m, p.x, p.y - 8, z() + 1, c.ang() / 12), p); c.ajoute(c.id + 'm', aiguillette(26, 2.2), (m) => c.R(m, p.x, p.y - 8, z() + 4, c.ang()), p);
    c.ajoute(c.id + 'b', des(70, (M, fin) => { mat(M, 'laiton', 'trait'); plaque(M, [rect(-1.8, -48, 1.8, 0)], -1.5, 1.5, 0.5, fin); mat(M, 'laiton', 'soleil'); plaque(M, [poly([[0, -40], [13, -50], [9, -62], [0, -68], [-9, -62], [-13, -50]])], -2, 3, 1.5, fin); }), (m) => c.R(m, p.x, p.y - 68, z() - 14, 0.3 * Math.sin(c.ang() * 5)), p);
    c.ajoute(c.id + 'p', des(150, (M, fin) => { for (const [x, l] of [[-34, 40], [34, 62]]) { mat(M, 'acier', 'poli'); FF.chaine(M, { p: [x, 0], y0: -68 - l, y1: -68, maille: 5 }, fin); mat(M, 'bronze', 'trait'); FF.vers(M, FF.debout(x, -68 - l - 40, 0), () => { const P = [[0, 40, 0], [4, 38, 0]]; for (let k = 0; k < 5; k++) { const y = 34 - k * 7, q = [8, 10.5, 11, 9.5, 6.5][k]; P.push([q * 0.7, y + 1, -0.8], [q, y - 4, 1]); } P.push([0, -3, 0]); FF.revolution(M, P, fin ? 18 : 8, { vif: 0.6 }); }); } }), (m) => c.R(m, p.x, p.y, z() - 8), p);
    train(c, p, 32, [[12, -0.55], [20, -1.25]]);
    return true; },

  moulin: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(130, (M, fin) => { mat(M, 'laiton-vieux', 'satin'); plaque(M, [[[-48, -100], [48, -100], [28, 2], [-28, 2]]], -26, -14, 4, fin); mat(M, 'bronze', 'trait'); for (let k = 0; k < 7; k++) { const y = -92 + k * 14, w = 48 - 20 * (y + 100) / 102 - 3; plaque(M, [rect(-w, y, w, y + 1.8)], -14, -12.5, 0, fin); for (let x = -w + (k % 2 ? 8 : 18); x < w - 4; x += 20) plaque(M, [rect(x, y + 1.8, x + 1.6, y + 14)], -14, -12.8, 0, fin); }
      plaque(M, [poly([[-38, 0], [38, 0], [24, 26], [0, 48], [-24, 26]])], -18, -4, 4, fin); mat(M, 'laiton', 'rond'); FF.boule(M, 0, 52, -10, 6, fin); plaque(M, [rect(-40, -3, 40, 4)], -16, -2, 2, fin);
      mat(M, 'noyer', 'trait'); plaque(M, [[[-13, -98], [13, -98], [13, -70], [7, -61], [-7, -61], [-13, -70]]], -14, -9, 2, fin); plaque(M, [rect(-74, -114, 74, -100)], -34, -4, 4, fin); mat(M, 'laiton', 'rond'); vis(M, 7, -82, -9, 2.6, fin);
      for (const [x, y] of [[-14, -40], [12, -18]]) { mat(M, 'email-nuit', 'poli'); plaque(M, [rond(x, y, 9, 20)], -14, -11, 1, fin); mat(M, 'laiton', 'rond'); FF.anneau(M, { p: [x, y], r: 11, r2: 8, ep: 4 }, fin); plaque(M, [rect(x - 9, y - 1, x + 9, y + 1)], -11, -9.5, 0, fin); plaque(M, [rect(x - 1, y - 9, x + 1, y + 9)], -11, -9.5, 0, fin); }
      mat(M, 'laiton', 'trait'); for (const s of [1, -1]) { for (let k = 0; k < 4; k++) { const x = s * (50 + k * 8); plaque(M, [poly([[x - 2, -100], [x + 2, -100], [x + 2, -80], [x, -75], [x - 2, -80]])], -8, -5, 1, fin); } plaque(M, [rect(Math.min(s * 48, s * 76), -90, Math.max(s * 48, s * 76), -86)], -10, -8, 0.5, fin); } }), (m) => c.R(m, p.x, p.y, z()), p);
    c.ajoute(c.id + 'v', des(96, (M, fin) => { for (let k = 0; k < 4; k++) FF.vers(M, FF.tourne(T * k / 4), () => { mat(M, 'noyer', 'trait'); plaque(M, [rect(-2.6, 4, 2.6, 90)], 0, 5, 1.2, fin); mat(M, 'laiton', 'trait'); plaque(M, [rect(20, 24, 23, 88)], 1, 3, 0.5, fin); plaque(M, [rect(11, 24, 12.6, 88)], 1, 3, 0, fin); for (let j = 0; j < 8; j++) plaque(M, [rect(2, 24 + j * 9, 23, 26.6 + j * 9)], 2, 4, 0.4, fin); }); mat(M, 'laiton', 'rond'); plaque(M, [rond(0, 0, 11)], -1, 9, 2, fin); moyeu(M, 9, 8, fin); }), (m) => c.R(m, p.x, p.y, z() + 8, c.ang()), p);
    train(c, p, 24, [[18, -0.35], [12, -1.4]]);
    return true; },

  papillon: (p, c) => { const z = c.z, bat = () => 0.12 + 0.85 * Math.abs(Math.sin(c.ang() * 2));
    c.ajoute(c.id, des(120, (M, fin) => { mat(M, 'bronze-vert', 'trait'); FF.tube(M, [[0, -30, -14], [6, -56, -14], [2, -80, -14], [-6, -104, -14]], 3.6, 8, false); feuille(M, 24, -72, 0.45, 24, -18, fin); feuille(M, -22, -86, 2.6, 22, -18, fin);
      mat(M, 'email-blanc', 'poli'); for (let k = 0; k < 9; k++) { const g = T * k / 9 + 0.2; plaque(M, [poly(oval(Math.cos(g) * 25, -24 + Math.sin(g) * 25, 19, 8, g, 18))], -14 + (k % 2) * 1.5, -11 + (k % 2) * 1.5, 1.4, fin); }
      mat(M, 'or', 'perle'); plaque(M, [rond(0, -24, 14, 28)], -12, -5, 3, fin); mat(M, 'laiton', 'rond'); for (let k = 0; k < 8; k++) FF.boule(M, Math.cos(T * k / 8) * 8, -24 + Math.sin(T * k / 8) * 8, -4, 2, fin); }), (m) => c.R(m, p.x, p.y, z()), p);
    c.ajoute(c.id + 'c', c.D.corps(), (m) => c.R(m, p.x, p.y + 10, z() + 14), p);
    for (const s of [1, -1]) c.ajoute(c.id + 'w' + s, ailes(s), (m) => c.Ry(m, p.x + s * 3, p.y + 10, z() + 16, -s * bat()), p);
    train(c, p, 24, [[12, -0.6], [20, -1.3]]);
    return true; },

  musique: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(130, (M, fin) => { mat(M, 'noyer', 'trait'); plaque(M, [rect(-74, 32, 74, 80)], -30, -20, 4, fin); plaque(M, [rect(-80, -82, 80, -54)], -24, -6, 5, fin); mat(M, 'or', 'poli'); plaque(M, [FF.etoile(0, 56, 17, 8, 0.42)], -20, -18.5, 0.5, fin); for (const s of [1, -1]) plaque(M, [FF.etoile(s * 40, 58, 8, 6, 0.45)], -20, -18.8, 0, fin);
      mat(M, 'laiton', 'rond'); FF.tube(M, [[-68, 38, -19], [68, 38, -19], [68, 74, -19], [-68, 74, -19], [-68, 38, -19]], 1.6, 6, false); for (const s of [1, -1]) { plaque(M, [poly([[s * 62, -56], [s * 78, -56], [s * 72, 6], [s * 66, 10], [s * 62, 6]])], -8, 2, 2.5, fin); vis(M, s * 70, 0, 2, 5, fin); plaque(M, [rect(Math.min(s * 40, s * 52), 28, Math.max(s * 40, s * 52), 36)], -22, -14, 2, fin); plaque(M, [rect(Math.min(s * 66, s * 80), -82, Math.max(s * 66, s * 80), -70)], -6, -3, 1, fin); vis(M, s * 70, -68, -5, 4, fin); } }), (m) => c.R(m, p.x, p.y, z()), p);
    c.ajoute(c.id + 't', c.D.musique(), (m) => { const a = c.ang(), k = Math.cos(a), s = Math.sin(a); m.set([1, 0, 0, p.x, 0, k, -s, p.y, 0, s, k, z() + 22]); }, p); c.ajoute(c.id + 'q', c.D.peigne(), (m) => c.R(m, p.x, p.y, z() + 40), p);
    c.ajoute(c.id + 'g', des(30, (M, fin) => { mat(M, 'acier', 'trait'); FF.tube(M, [[0, -24, 0], [0, 24, 0]], 2, 6, false); mat(M, 'laiton', 'satin'); plaque(M, [rect(2, -8, 18, 14)], -1, 1, 0.5, fin); plaque(M, [rect(-18, -8, -2, 14)], -1, 1, 0.5, fin); mat(M, 'laiton', 'rond'); FF.boule(M, 0, 26, 0, 4.5, fin); }), (m) => c.Ry(m, p.x + 90, p.y - 16, z(), c.ang() * 7), p);
    train(c, p, 32, [[10, -0.5], [20, -1.35]]);
    return true; },

  lanterne: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(120, (M, fin) => { mat(M, 'laiton', 'rond'); FF.anneau(M, { p: [0, 96], r: 13, r2: 8, ep: 5 }, fin); mat(M, 'laiton', 'trait'); plaque(M, [poly([[-52, 62], [52, 62], [30, 74], [12, 86], [-12, 86], [-30, 74]])], -4, 10, 4, fin); plaque(M, [rect(-54, 56, 54, 63)], -6, 12, 2, fin);
      plaque(M, [rect(-50, -16, 50, -8)], -6, 12, 2, fin); plaque(M, [poly([[-44, -16], [44, -16], [28, -30], [-28, -30]])], -4, 8, 3, fin); mat(M, 'noyer', 'trait'); plaque(M, [rect(-38, -42, 38, -30)], -10, 6, 4, fin); mat(M, 'laiton', 'rond'); for (const s of [1, -1]) { FF.boule(M, s * 52, 59, 6, 5, fin); FF.boule(M, s * 30, -44, 0, 6, fin); }
      mat(M, 'or', 'poli'); for (const [x, y, r] of [[-70, 40, 10], [68, 66, 8], [72, 10, 6], [-64, 82, 6]]) plaque(M, [FF.etoile(x, y, r, 5, 0.45)], -8, -5, 1, fin); }), (m) => c.R(m, p.x, p.y, z() + 24), p);
    c.ajoute(c.id + 'c', des(80, (M, fin) => { for (let k = 0; k < 6; k++) { const g = T * k / 6, x = Math.cos(g) * 42, y = Math.sin(g) * 42; mat(M, 'laiton', 'poli'); FF.tube(M, [[x, -36, y], [x, 36, y]], 3, 8, false); if (k % 2) continue; const h = g + T / 12, ux = Math.cos(h), uz = Math.sin(h); mat(M, k === 0 ? 'rubis' : k === 2 ? 'email-nuit' : 'huile', 'poli'); FF.vers(M, [-uz, 0, ux, 0, 1, 0, ux, 0, uz, ux * 36, 0, uz * 36], () => { plaque(M, [rect(-19, -30, 19, 30), FF.cercle(11, 16, 0, 0, -1)], -1, 1, 0.5, fin); mat(M, 'or', 'poli'); plaque(M, [FF.etoile(0, 0, 10, 6, 0.45)], -0.6, 0.6, 0, fin); }); }
      mat(M, 'laiton', 'poli'); for (const y of [-36, 36]) FF.tube(M, Array.from({ length: 25 }, (_, i) => [Math.cos(T * i / 24) * 42, y, Math.sin(T * i / 24) * 42]), 2.4, 6, false); }), (m) => c.Ry(m, p.x, p.y + 24, z() + 24, c.ang()), p);
    c.ajoute(c.id + 'f', des(24, (M, fin) => { mat(M, 'laiton', 'rond'); plaque(M, [rect(-9, -22, 9, -12)], -5, 5, 2, fin); mat(M, 'huile', 'poli'); FF.vers(M, FF.debout(0, 0, 0), () => FF.revolution(M, [[0, 18, 0], [7, 6, 0], [10, -4, 0], [7, -11, 0], [0, -13, 0]], 20)); }), (m) => c.R(m, p.x, p.y + 18, z() + 24, 0.06 * Math.sin(c.ang() * 9)), p);
    train(c, p, 36, [[12, p.x < 0 ? 3.6 : -0.45]]);
    return true; },

  danseuse: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(130, (M, fin) => { const toit = [[-72, 68], [0, 108], [72, 68]]; for (let k = 0; k < 8; k++) { mat(M, k % 2 ? 'email-blanc' : 'rubis', 'poli'); const x0 = -72 + k * 18, x1 = x0 + 18; plaque(M, [poly([[x0, 68], [x1, 68], [(x1) * 0.12, 106], [x0 * 0.12, 106]])], -6 - (k % 2), 4 - (k % 2), 1.5, fin); plaque(M, [poly([[x0, 68], [x0 + 9, 57], [x1, 68]])], -2, 6, 1.5, fin); }
      mat(M, 'laiton', 'rond'); FF.tube(M, [[toit[0][0], 68, 6], [72, 68, 6]], 2.6, 8, false); FF.boule(M, 0, 111, 0, 6, fin); mat(M, 'acier', 'trait'); FF.tube(M, [[0, 112, 0], [0, 132, 0]], 1.4, 6, false); mat(M, 'rubis', 'poli'); plaque(M, [poly([[1, 130], [22, 125], [1, 118]])], -0.5, 0.5, 0.3, fin);
      mat(M, 'laiton', 'trait'); for (const s of [1, -1]) FF.tube(M, [[s * 64, -38, -18], [s * 64, 68, -4]], 3, 8, false); FF.tube(M, [[0, -38, -28], [0, 66, -28]], 4.5, 8, false);
      mat(M, 'noyer', 'trait'); plaque(M, [poly(oval(0, -40, 76, 17, 0, 40))], -20, -6, 4, fin); mat(M, 'laiton', 'rond'); FF.tube(M, oval(0, -40, 76, 17, 0, 40).concat([[76, -40]]).map((q) => [q[0], q[1], -4]), 2.2, 6, false); for (let k = -3; k <= 3; k++) FF.boule(M, k * 21, -50 + k * k * 0.9, -4, 3.4, fin); }), (m) => c.R(m, p.x, p.y + 14, z() + 26), p);
    c.ajoute(c.id + 'd', c.D.danseuse(), (m) => c.Ry(m, p.x, p.y + 34, z() + 34, c.ang()), p);
    for (let k = 0; k < 3; k++) c.oiseau(k, () => { const a = c.ang() + T * k / 3; return { x: p.x + 50 * Math.cos(a), y: p.y - 14 - 8 * Math.sin(a) + 3 * Math.sin(a * 3), z: z() + 36 + 26 * Math.sin(a), e: 0.36, v: 0.5 * Math.sin(a * 4) }; }, 'd' + k);
    return true; },

  aiguille: (p, c) => { const z = c.z;
    c.ajoute(c.id, des(110, (M, fin) => { mat(M, 'laiton', 'rond'); FF.anneau(M, { r: 50, r2: 42, ep: 14 }, fin); mat(M, 'email-blanc', 'poli'); plaque(M, [rond(0, 0, 43, 56)], -9, -2, 1, fin); graduations(M, 0, 0, 43, fin);
      for (const s of [1, -1]) { mat(M, 'bronze', 'tour'); FF.timbre(M, { p: [s * 31, 70], r: 17 }, fin); mat(M, 'laiton', 'trait'); FF.tube(M, [[s * 26, 40, -2], [s * 31, 68, 0]], 2.6, 8, false); FF.tube(M, [[s * 26, -40, -2], [s * 40, -62, 0]], 4, 8, false); FF.boule(M, s * 40, -64, 0, 6, fin); }
      FF.tube(M, [[-31, 74, 0], [-18, 90, 0], [18, 90, 0], [31, 74, 0]], 2.4, 8, false); FF.boule(M, 0, 62, 0, 6, fin); FF.tube(M, [[0, 48, 0], [0, 60, 0]], 2, 6, false);
      if (p.fleche) { mat(M, 'or', 'poli'); const A = []; for (let i = 0; i <= 14; i++) { const g = 0.8 - i * 0.12; A.push([Math.sin(-g) * 24, Math.cos(g) * 24, 0]); } FF.tube(M, A, 1.8, 6, false); const q = A[A.length - 1], a = A[A.length - 3], dx = q[0] - a[0], dy = q[1] - a[1], n = Math.hypot(dx, dy), u = [dx / n, dy / n]; plaque(M, [poly([[q[0] + u[0] * 9, q[1] + u[1] * 9], [q[0] - u[1] * 6, q[1] + u[0] * 6], [q[0] + u[1] * 6, q[1] - u[0] * 6]])], -1.5, 1, 0.3, fin); } }), (m) => c.R(m, p.x, p.y, z()), p);
    c.ajoute(c.id + 'm', aiguillette(38, 3.4), (m) => c.R(m, p.x, p.y, z() + 3, c.ang()), p);
    train(c, p, 24, [[10, -0.75], [16, -1.5]]);
    return true; }
};

/* ---------------------------------- à l'écran ---------------------------------- */
const lire = () => { try { return JSON.parse(localStorage.getItem('ro-reparer')) || {}; } catch (e) { return {}; } };
let faits = null, k = 0, repare = false, barreHaut = null, sons = [];
const garder = () => { try { localStorage.setItem('ro-reparer', JSON.stringify({ k, faits })); } catch (e) { /* appareil sans mémoire */ } };
const son = (genre, force, hauteur) => RO.dire('son', { genre, force, hauteur });
/* on s'approche du mécanisme, en laissant la place de poser autour */
const cadre = (et) => { const [x0, y0, x1, y1] = E.boite(et), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, l = Math.max(400, x1 - x0 + 24), h = Math.max(240, y1 - y0 + 16); return [cx - l / 2, cy - h / 2, cx + l / 2, cy + h / 2]; };
const A = E.atelier({ permis: ['dents', 'couche'], cadre, depart: () => R.neuf(k), fixe: (p) => !!p.fixe,
  tiroir: () => R.reserve(k, A.et),
  rendu: (at, q) => { if (q.res !== undefined) return; const o = copie(q); delete o.i; delete o.x; delete o.y; delete o.c; (at.et.rendus = at.et.rendus || []).push(Object.assign(o, { cle: 'x' + q.i, qte: 1 })); },
  haut: (h) => { barreHaut = h; entete(); },
  change: (at) => { const bon = R.juger(k, at.et); if (bon && !repare) { repare = true; faits[k] = 1; garder(); at.fete = 9; fete(); entete(); at.dire('Réparé.', 5); if (globalThis.MENU && globalThis.MENU.reussir) globalThis.MENU.reussir('reparer'); } else if (!bon && repare) { repare = false; at.fete = 0; entete(); } },
  quitter: () => { barreHaut = null; sons = []; } });
R.atelier = A;
const ouvrir = (i) => { k = mod(i, R.PANNES.length); repare = false; A.fete = 0; sons = []; garder(); A.charger(R.neuf(k), true); A.annul.length = 0; entete(); A.dire(R.PANNES[k].dit, 6); };
const entete = () => { const h = barreHaut; if (!h) return; h.textContent = '';
  A.bouton(h, '‹', () => ouvrir(k - 1), 'panne précédente');
  const s = document.createElement('span'); s.textContent = (k + 1) + ' / ' + R.PANNES.length + (faits && faits[k] ? ' ✓' : ''); h.appendChild(s);
  A.bouton(h, '›', () => ouvrir(k + 1), 'panne suivante');
  A.bouton(h, 'Annuler', () => A.annuler()); A.bouton(h, 'Recommencer', () => ouvrir(k)); A.bouton(h, '?', () => A.dire(R.PANNES[k].dit, 6), 'la panne');
  if (repare) A.bouton(h, 'Suivant ›', () => ouvrir(k + 1)).className = 'ici'; };
/* la fête : quelques notes, propres à chaque objet */
const fete = () => { const P = A.et.p.filter((p) => p.cible).map((p) => p.t + (p.bout || ''));
  const air = P.some((t) => /coucou|oiseau/.test(t)) ? [['timbre', 1.5], ['timbre', 1.19], ['timbre', 1.5], ['timbre', 1.19]] : P.some((t) => /musique/.test(t)) ? [1, 1.25, 1.5, 2, 1.68, 1.5, 1.25, 1].map((h) => ['timbre', h]) : [['timbre', 1], ['timbre', 1.33], ['timbre', 1.68], ['timbre', 2]];
  sons = air.map((a, i) => ({ t: 0.25 + i * 0.28, g: a[0], h: a[1] })); };
const pas = (dt) => { A.pas(dt); if (A.fete > 0) A.fete -= dt; for (const s of sons) { s.t -= dt; if (s.t <= 0 && !s.fait) { s.fait = true; son(s.g, 0.55, s.h); } } };
R.ouvrir = ouvrir; R.ou = () => k;
RO.objets = RO.objets || [];
RO.objets.push({ id: 'reparer', nom: 'Réparer',
  entrer: () => { if (!faits) { const g = lire(); faits = g.faits || {}; k = g.k || 0; } repare = false; A.fete = 0; A.entrer(); A.dire(R.PANNES[k].dit, 7); },
  sortir: () => A.sortir(), pas, rendre: () => A.rendre(), doigt: (t, x, y, id) => A.doigt(t, x, y, id) });
R.pas = pas;
})();

/* La Compagnie du Grenier · gr-chat.js : le chat roux du grenier (40 cm : un géant). Comportement sans DOM, déterministe ; au rendu, un seul maillage déformé (2 appels : corps et trait).
 *  GR.chat(M, R, V|null, { graine, premiere, gestes }) → C : .pas(dt) · .appeler(geste?) · .distraire('fil'|'sardine'|'lampe'|'musique'|'carton'|{x,z}) · .toucher(x,y,z) → { qui:'chat', texte } | null
 *  .humeur ('dort'|'guette'|'joue'|'curieux'|'ronron'…) · .position · .surTable() · .geste · .stats. Il charge après gr-peuple.js pour GR.vie (grille), à l'appel seulement.
 *  Il dort dans son panier, monte sur la table, fait UNE chose, repart. Protégé, il ne casse rien : le train attend devant lui et siffle.
 */
(function (R0) {
'use strict';
const GR = R0.GR = R0.GR || {}, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, abs = Math.abs, min = Math.min, max = Math.max, atan2 = Math.atan2, sqrt = Math.sqrt;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
const tour = (a) => atan2(sin(a), cos(a));

/* ═════════ les postures : hanche, poitrail, tête, appuis, queue (repère du chat : x vers l'avant, y vers le haut, z à sa droite) ═════════ */
/* h,p,t = [x,y] ; dos = bombé ; bec = inclinaison de la tête ; av, ar = [x,y,z] des pattes ; talon = [dx,dy] du jarret ; q = [élévation, courbe, enroulement, amplitude, vitesse] ; rond = corps enroulé ; yeux 0..1 */
const POSES = {
  debout: { h: [-9, 17], p: [7, 16.5], t: [16, 23], dos: .6, bec: 0, av: [8, 0, 4], ar: [-10, 0, 4.4], talon: [-2.6, 4.6], q: [1.15, .06, 0, .14, 1.6], rond: 0, yeux: 1 },
  assis: { h: [-5, 6], p: [3, 17], t: [8, 27.5], dos: .4, bec: -.05, av: [6, 0, 3], ar: [1, 0, 6.4], talon: [-7, 1.4], q: [-.2, -.02, .34, .1, 1], rond: 0, yeux: 1 },
  sphinx: { h: [-9, 6.4], p: [7, 7.6], t: [14, 16.5], dos: .8, bec: 0, av: [19, 0, 3.4], ar: [-4, 0, 7.6], talon: [-7.5, 1.2], q: [0, 0, .24, .25, 1.5], rond: 0, yeux: 1 },
  boule: { h: [-8, 6], p: [6, 6], t: [12, 6.5], dos: 2, bec: -.5, av: [13, 0, 1], ar: [0, 0, 5], talon: [-6, 1.2], q: [0, 0, .28, .03, .6], rond: 3.3, yeux: 0 },
  tapi: { h: [-9, 12], p: [7, 8], t: [16, 12.5], dos: .2, bec: .06, av: [13, 0, 3.6], ar: [-8, 0, 5], talon: [-5.5, 3], q: [.15, .02, 0, .55, 6], rond: 0, yeux: 1 },
  boire: { h: [-9, 16.5], p: [7, 11], t: [16, 8.5], dos: .6, bec: -.55, av: [10, 0, 3.8], ar: [-9, 0, 4.4], talon: [-2.6, 4.6], q: [.5, .08, 0, .18, 1.2], rond: 0, yeux: .5 },
  etire: { h: [-9, 19], p: [6, 6.5], t: [15, 12], dos: -2, bec: .25, av: [21, 0, 4], ar: [-9, 0, 4.6], talon: [-2.4, 4.8], q: [1.4, .1, 0, .06, 1], rond: 0, yeux: 0 },
  saut: { h: [-11, 15], p: [8, 17], t: [18, 20], dos: 1, bec: 0, av: [19, 8, 3.4], ar: [-21, 7, 3.6], talon: [3, 3], q: [.2, .03, 0, .1, 3], rond: 0, yeux: 1 },
  ronron: { h: [-5, 6], p: [3, 16], t: [7, 27], dos: .5, bec: .28, av: [6, 0, 3], ar: [1, 0, 6.4], talon: [-7, 1.4], q: [-.2, -.02, .34, .2, 2], rond: 0, yeux: .12 },
};
const copier = (p) => ({ h: p.h.slice(), p: p.p.slice(), t: p.t.slice(), dos: p.dos, bec: p.bec, av: p.av.slice(), ar: p.ar.slice(), talon: p.talon.slice(), q: p.q.slice(), rond: p.rond, yeux: p.yeux });
const glisser = (A, B, k) => { for (const n of ['h', 'p', 't', 'av', 'ar', 'talon', 'q']) for (let i = 0; i < A[n].length; i++) A[n][i] = mel(A[n][i], B[n][i], k); for (const n of ['dos', 'bec', 'rond', 'yeux']) A[n] = mel(A[n], B[n], k); };

const GESTES = ['viaduc', 'yeux', 'boire', 'carton', 'patte', 'tasse', 'etirer'];
const HUMEUR = { dort: 'dort', viaduc: 'dort', yeux: 'guette', patte: 'joue', carton: 'curieux', boire: 'curieux', tasse: 'joue', etirer: 'curieux', ronron: 'ronron', jeu: 'joue', marche: 'curieux' };
/* pattes dans l'ordre de la marche féline : arrière gauche, avant gauche, arrière droit, avant droit */
const PATTES = [{ avant: false, c: -1, dec: 0 }, { avant: true, c: -1, dec: .25 }, { avant: false, c: 1, dec: .5 }, { avant: true, c: 1, dec: .75 }];
const FOULEE = 17, APPUI = .68, PANIER = { x: -63, y: 12.5, z: -205 }, BORD = { x: -20, sol: -98, table: -50 };

GR.chat = (M, R, V, opt) => {
  opt = opt || {}; const hasard = GR.hasard(opt.graine || 5), entre = (a, b) => a + (b - a) * hasard();
  const G = GR.vie.grille(M), veh = [];
  const C = { position: { x: PANIER.x, y: PANIER.y, z: PANIER.z }, geste: 'dort', humeur: 'dort', t: 0, ou: 'panier', stats: { visites: 0, sifflets: 0, arrets: 0, poussees: 0, chutes: 0 } };
  let lacet = -.6, tangage = 0, pose = copier(POSES.boule), but = POSES.boule, vitPose = 3, phase = 0, marche = 0, regard = null, gy = 0, gp = 0, reste = 0;
  let reveil = false, enVol = false, reserve = null, bloque = 0;
  const leveQ = new Float32Array(10);
  /* de combien une boule entre dans un véhicule (ceux sur leurs rails) */
  const dedans = (x, y, z, r, v) => { if (y + r < v.y + .5 || y - r > v.y + 9) return 0; const dx = x - v.x, dz = z - v.z, l = abs(dx * v.ux + dz * v.uz), t = abs(dz * v.ux - dx * v.uz); return max(0, r - .7 - hyp(max(0, l - v.d), max(0, t - 3.2))); };
  const occupe = (x, y, z, r) => veh.some((v) => dedans(x, y, z, r, v) > 0);
  const gene = (L) => { let k = 0; for (const b of L) for (const v of veh) k = max(k, dedans(b.x, b.y, b.z, b.r, v)); return k; };
  let script = [], etape = null, prochaine = opt.premiere != null ? opt.premiere : 45, caresses = 0, tCaresse = -99, tSifflet = -99, forcee = 0;
  const pieds = PATTES.map(() => ({ x: PANIER.x, y: PANIER.y, z: PANIER.z, de: null, leve: 0 }));
  const tasse = { x: 62, z: 62, y: 76, vx: 0, vy: 0, vz: 0, tombe: false, t: 0, rz: 0 }, boite = { x: 0, y: 76, z: 0, vu: false };
  let dernier = -1;

  const table = () => M.supports.table;
  const sol = (x, z) => { const h = GR.hauteurSol(M, 'table', x, z); return h === h ? h : table().y; };
  const monde = (x, y, z) => { if (abs(pose.rond) > .02) { const r = 30 / pose.rond, th = x / r, rz = r - z; x = rz * sin(th); z = r - rz * cos(th); } if (tangage) { const c = cos(tangage), s = sin(tangage), dy = y - 12, a = x * c - dy * s; y = 12 + x * s + dy * c; x = a; } const c = cos(lacet), s = sin(lacet), P = C.position; return [P.x + c * x + s * z, P.y + y, P.z - s * x + c * z]; };
  const replanter = () => { PATTES.forEach((p, i) => { const q = p.avant ? pose.av : pose.ar, w = monde(q[0], q[1], q[2] * p.c); Object.assign(pieds[i], { x: w[0], y: w[1], z: w[2], de: null, leve: 0 }); }); };

  /* ── les étapes d'un scénario ── */
  const poser = (nom, v) => { but = POSES[nom]; vitPose = v || 3; };
  /* marcher : sur la table en évitant les meubles, ailleurs tout droit ; y imposé à l'arrivée si donné */
  const aller = (x, z, o) => { o = o || {}; let route = null, i = 0, y0 = 0, L = 1, att = 0; return (dt) => { const P = C.position;
    if (!route) { route = o.sol === 0 ? [{ x, z }] : G.chemin('table', P.x, P.z, x, z, 8).filter((p, k, T) => k % 3 === 2 || k === T.length - 1); y0 = P.y; poser('debout', 3); L = hyp(x - P.x, z - P.z) || 1; }
    const b = route[i], dx = b.x - P.x, dz = b.z - P.z, d = hyp(dx, dz), dernierPas = i === route.length - 1;
    const voulu = atan2(-dz, dx), ecart = tour(voulu - lacet), tourne = borne(ecart, -1.9 * dt, 1.9 * dt); if (d > 2.5) lacet += tourne;
    if (o.sol !== 0 && G.type('table', P.x + cos(lacet) * 20, P.z - sin(lacet) * 20) === 1 && G.type('table', P.x, P.z) !== 1 && att < 20) { if (veh.some((v) => v.v > 2 && hyp(v.x - P.x - cos(lacet) * 20, v.z - P.z + sin(lacet) * 20) < 24 + v.v)) { att += dt; marche = 0; regard = 'train'; poser('debout', 3); return false; } }
    const lente = o.vite || 13, v = lente * max(.15, 1 - abs(ecart) / 1.6) * (dernierPas ? borne(d / 9, .35, 1) : 1), pas = min(d, v * dt);
    P.x += cos(lacet) * pas; P.z -= sin(lacet) * pas; if (d < 7) { P.x += (dx - P.x + P.x) * 0; P.x += (b.x - P.x) * min(1, dt * 2); P.z += (b.z - P.z) * min(1, dt * 2); }
    const reste_ = hyp(x - P.x, z - P.z); P.y = o.sol === 0 ? 0 : o.y != null && reste_ < 26 ? mel(P.y, o.y, min(1, dt * 3)) : mel(P.y, sol(P.x, P.z), min(1, dt * 4));
    marche = 1; phase += (pas + abs(tourne) * 7) / FOULEE; if (d < (dernierPas ? 2 : 6)) { i++; if (i >= route.length) { marche = 0; return true; } } att = o.sol !== 0 ? att : 0; return false; }; };
  const sauter = (x, y, z, haut) => { let t = 0, de = null, att = 0, h = haut, essai = 0; const x0 = x, z0 = z; return function saut(dt) { const P = C.position; if (!de) { de = [P.x, P.y, P.z]; marche = 0; } t += saut.bond ? dt * 2 : dt; /* coincé : il n'hésite pas */ const cap = atan2(-(z - de[2]), x - de[0]); lacet += borne(tour(cap - lacet), -2.6 * dt, 2.6 * dt);
    if (t <= .9) { poser('tapi', 5); regard = [x, y + 8, z]; reserve = { x, y: y + 9, z, r: 17 }; return false; }
    if (!enVol && u0(t) < .1) { /* avant de bondir : la place est-elle libre ? */ reserve = { x, y: y + 9, z, r: 17 }; if (occupe(x, y + 9, z, 17)) { t = .9; att += dt; regard = 'train'; if (att > 1.5) { att = 0; essai++; x = x0 + (essai % 2 ? 1 : -1) * 22 * (1 + ((essai - 1) / 2 | 0) % 3); z = z0; } return false; }
      for (let k = 1; k < 8; k++) if (occupe(mel(de[0], x, k / 8), mel(de[1], y, k / 8) + 8, mel(de[2], z, k / 8), 12)) h = max(haut, 34); }
    const u = min(1, u0(t));
    if (u < 1) { enVol = true; reserve = { x, y: y + 9, z, r: 17 }; poser(u < .68 ? 'saut' : 'tapi', 9); P.x = mel(de[0], x, u); P.z = mel(de[2], z, u); P.y = mel(de[1], y, u) + 4 * u * (1 - u) * h; tangage = borne((y - de[1] + 4 * h * (1 - 2 * u)) / 130, -.75, .8) * sin(PI * u); replanter(); return false; }
    enVol = false; reserve = null; tangage = 0; poser('tapi', 8); P.x = x; P.y = y; P.z = z; if (t > 2.05) { poser('debout', 3); return true; } return false; }; };
  const u0 = (t) => (t - .9) / .75;
  const tenir = (nom, duree, fn, v) => { let t = 0; return (dt) => { if (!t) poser(nom, v); t += dt; marche = 0; return (fn && fn(t, dt) === true) || t >= duree; }; };
  const tourner = (x, z) => { let t = 0; return (dt) => { t += dt; const e = tour(atan2(-(z - C.position.z), x - C.position.x) - lacet), d = borne(e, -1.5 * dt, 1.5 * dt); lacet += d; marche = abs(e) > .12 ? 1 : 0; phase += abs(d) * 9 / FOULEE; return abs(e) < .12 || t > 4; }; };

  /* ── les trains ── */
  const trainProche = (x, z, r) => { let m = null, md = r || 1e9; for (const v of veh) { const d = hyp(v.x - x, v.z - z); if (d < md) { md = d; m = v; } } return m; };
  /* le chat est sur la voie : les trains s'arrêtent devant lui (R.gardes, gr-trains), sifflent, et il finit par se réveiller */
  let tenuDepuis = null;
  const retenir = () => { let tenu = false; for (const id in R.trains) if (R.trains[id].garde) { tenu = true; if (tenuDepuis == null) { tenuDepuis = C.t; C.stats.arrets++; } C.stats.attente = max(C.stats.attente || 0, C.t - tenuDepuis); if (C.t - tenuDepuis > 7) reveil = true; if (C.t - tSifflet > 7) { tSifflet = C.t; C.stats.sifflets++; if (R.conduire && !(M.trains[id] && M.trains[id].conduite === 'main')) R.conduire(id, { sifflet: true }); } } if (!tenu) tenuDepuis = null; };

  /* ── les scénarios : monter, faire UNE chose, repartir ── */
  const monter = () => [sauter(-38, 0, -168, 12), aller(-30, -135, { sol: 0 }), aller(BORD.x, BORD.sol, { sol: 0 }), sauter(BORD.x, sol(BORD.x, BORD.table), BORD.table, 38), tenir('debout', .6, () => { C.ou = 'table'; })];
  const rentrer = () => [aller(BORD.x, BORD.table, {}), sauter(BORD.x, 0, BORD.sol, 14), tenir('debout', .1, () => { C.ou = 'sol'; }), aller(-45, -160, { sol: 0 }), sauter(PANIER.x, PANIER.y, PANIER.z, 20), tenir('debout', 1.4, () => { C.ou = 'panier'; lacet += .02; }), tenir('boule', 4, () => { regard = null; C.geste = 'dort'; prochaine = entre(120, 220); }, 1.3)];
  const pointViaduc = () => { let mieux = null; const s = {}; for (const id in M.voies) { const v = M.voies[id], cb = GR.voies.courbe(M, id); if (!cb) continue; const m = (v.morceaux || []).filter((q) => q.genre === 'pont').sort((a, b) => b.a - b.de - (a.a - a.de))[0]; for (let u = m ? (m.de + m.a) / 2 : 0; u <= cb.longueur; u += m ? 1e9 : 8) { cb.en(u, s); if (abs(s.x) < 100 && abs(s.z) < 55) { const note = (m ? 100 : 0) + s.y - 76 - abs(s.ty || 0) * 20; if (!mieux || note > mieux.note) mieux = { note, x: s.x, y: s.y, z: s.z, tx: s.tx, tz: s.tz }; } } } return mieux; };
  const libre = (r, pres) => G.place('table', pres ? pres.x : entre(-60, 60), pres ? pres.z : entre(-20, 40), r, 8) || { x: -20, z: 20 };
  const eau = () => { for (const k in M.objets) { const o = M.objets[k]; if (/^(mare|assiette-lac)$/.test(o.modele) && (o.support || 'sol') === 'table') return o; } return { x: -52, z: 30 }; };
  const voiePres = () => { const s = {}; const L = Object.keys(M.voies); for (let n = 0; n < 40; n++) { const id = L[hasard() * L.length | 0], cb = id && GR.voies.courbe(M, id); if (!cb) continue; cb.en(hasard() * cb.longueur, s); if (abs(s.x) < 90 && s.z > 10 && abs(s.y - sol(s.x, s.z)) < 4) return { x: s.x, z: s.z, tx: s.tx, tz: s.tz }; } return { x: 0, z: 46, tx: 1, tz: 0 }; };

  const SCENARIOS = {
    viaduc() { const v = pointViaduc(); if (!v) return SCENARIOS.yeux(); const fx = -v.tz, fz = v.tx, sens = v.z * fz > 0 ? -1 : 1, x = v.x + fx * sens * 2, z = v.z + fz * sens * 2; let att = 0;
      return [aller(x - fx * sens * 30, z - fz * sens * 30, {}), (dt) => { marche = 0; poser('assis', 2.5); regard = 'train'; att += dt; return att > 25 || !veh.some((q) => q.v > 1 && hyp(q.x - x, q.z - z) < 75); }, aller(x, z, { y: v.y - .6, vite: 17 }), tourner(x + fx * sens * 40, z + fz * sens * 40), tenir('sphinx', 2.5, () => { regard = 'train'; return reveil; }, 2), tenir('boule', entre(9, 13), () => { regard = null; return reveil; }, 1.4), tenir('sphinx', 1.2, () => { regard = 'oeil'; }, 3), tenir('etire', 1.6, () => { regard = null; }, 3), aller(BORD.x, BORD.table + 25, {})]; },
    yeux() { const q = voiePres(), p = libre(13, { x: q.x, z: q.z - 20 }); return [aller(p.x, p.z, {}), tourner(q.x, q.z + 6), tenir('assis', 5, () => { regard = 'train'; }, 2), tenir('sphinx', 12, () => { regard = 'train'; }, 1.5), tenir('assis', 2, () => { regard = 'oeil'; }, 2)]; },
    patte() { const q = voiePres(), nx = -q.tz, nz = q.tx, s = nz > 0 ? 1 : -1, x = q.x + nx * s * 26, z = q.z + nz * s * 26; let coup = 0;
      return [aller(x, z, {}), tourner(q.x, q.z), tenir('tapi', 22, (t, dt) => { regard = 'train'; const v = trainProche(q.x, q.z, 9); if (v && v.rang > 0 && t > 1.5) coup = coup || .001; if (coup) { coup += dt; const u = sin(min(1, coup / .8) * PI); but = POSES.tapi; pieds[3].coup = u; if (u > .9 && coup < .6 && v && !pieds[3].fait) { pieds[3].fait = 1; C.stats.poussees++; const fort = M.reglages.protege === false ? 70 : 6; if (R.pousser) R.pousser(v.train + ':' + v.rang, [-nx * s * fort, 0, -nz * s * fort]); } if (coup > 1.4) return true; } return false; }, 3), tenir('assis', 3, () => { pieds[3].coup = 0; pieds[3].fait = 0; regard = 'train'; }, 2)]; },
    carton() { const p = libre(14); return [tenir('assis', .1, () => { boite.x = p.x; boite.z = p.z; boite.y = sol(p.x, p.z); boite.vu = true; }), aller(p.x - 24, p.z + 6, {}), tourner(p.x, p.z), tenir('tapi', 2.2, () => { regard = [boite.x, boite.y + 4, boite.z]; }, 3), sauter(p.x, sol(p.x, p.z) + 1, p.z, 17), tourner(p.x, p.z + 60), tenir('assis', 9, () => { regard = 'oeil'; }, 2), tenir('boule', 9, () => { regard = null; }, 1), tenir('assis', 2, () => { regard = 'train'; }, 2), sauter(p.x - 22, sol(p.x - 22, p.z), p.z, 14), tenir('debout', .5, () => { boite.vu = false; })]; },
    boire() { const e = eau(); return [aller(e.x - 24, e.z + 2, {}), tourner(e.x, e.z), tenir('boire', 9, (t) => { regard = null; }, 2), tenir('assis', 3, () => { regard = 'oeil'; }, 2)]; },
    tasse() { let pousse = 0; return [aller(tasse.x - 17, tasse.z - 8, {}), aller(tasse.x - 11.5, tasse.z - 8, { vite: 7 }), tourner(tasse.x, tasse.z), tenir('assis', 2.5, () => { regard = [tasse.x, tasse.y + 3, tasse.z]; }, 2), tenir('assis', 2.2, () => { regard = 'oeil'; }),
      tenir('assis', 4.6, (t, dt) => { regard = t > 3.4 ? 'oeil' : [tasse.x, tasse.y, tasse.z]; const u = max(0, sin(min(t, 3.6) * PI / 1.2)); pieds[3].coup = u; pieds[3].vers = [tasse.x - 2 + pousse * .6, tasse.y + 3, tasse.z - 1]; if (u > .85 && !tasse.tombe && tasse.t <= 0) { pousse += dt * 4; tasse.x += dt * 1.6; tasse.z += dt * 4; if (tasse.z > 66.5) { tasse.tombe = true; tasse.vz = 9; tasse.vy = 4; C.stats.chutes++; } } }), tenir('assis', 3.5, () => { pieds[3].coup = 0; pieds[3].vers = null; regard = [tasse.x, 2, tasse.z + 4]; }), tenir('assis', 3, () => { regard = 'oeil'; })]; },
    etirer() { const p = libre(15); return [aller(p.x, p.z, {}), tenir('etire', 3, () => { regard = null; }, 2), tenir('debout', 1, null, 2), tenir('assis', 8, () => { regard = 'oeil'; }, 2)]; },
  };

  const lancer = (nom) => { enVol = false; reserve = null; const g = SCENARIOS[nom] ? nom : GESTES[hasard() * GESTES.length | 0]; C.geste = g; C.stats.visites++; reveil = false; script = (C.ou === 'table' ? [] : monter()).concat(SCENARIOS[g](), rentrer()); etape = null; };
  C.appeler = (g) => { if (C.ou === 'panier') { lancer(g); return true; } if (C.ou === 'table') { C.geste = SCENARIOS[g] ? g : 'yeux'; script = SCENARIOS[C.geste]().concat(rentrer()); etape = null; return true; } return false; };
  C.distraire = (o) => { const nom = typeof o === 'string' ? o : (o && o.objet) || 'fil', p = o && o.x != null ? o : null;
    if (nom === 'caresse' || nom === 'musique') { C.geste = 'ronron'; if (C.ou === 'table') { script = [tenir('ronron', 6, () => { regard = 'oeil'; }, 3)].concat(rentrer()); etape = null; } else forcee = 4; return true; }
    const q = p || libre(12); const jeu = [aller(q.x - 18, q.z, {}), tourner(q.x, q.z), tenir('tapi', 2.4, () => { regard = [q.x, sol(q.x, q.z) + 2, q.z]; }, 4), sauter(q.x - 6, sol(q.x - 6, q.z), q.z, 9), tenir(nom === 'carton' ? 'boule' : 'sphinx', 7, () => { regard = [q.x + 8, sol(q.x, q.z), q.z]; }, 3)];
    if (C.ou === 'panier') { script = monter().concat(jeu, rentrer()); } else if (C.ou === 'table') { tangage = 0; script = jeu.concat(rentrer()); } else return false; C.geste = 'jeu'; etape = null; return true; };
  C.toucher = (x, y, z) => { const P = C.position; if (hyp(x - P.x, z - P.z) > 19 || abs(y - P.y - 10) > 28) return null; caresses = C.t - tCaresse < 6 ? caresses + 1 : 1; tCaresse = C.t; forcee = 3; const T = (GR.textes && GR.textes.chat) || { phrases: ['Il ronronne.'] };
    if (caresses >= 3 && C.ou === 'table') { caresses = 0; C.geste = 'ronron'; script = [tenir('ronron', 2.5, () => { regard = 'oeil'; })].concat(rentrer()); etape = null; } return { qui: 'chat', texte: T.phrases[hasard() * T.phrases.length | 0] }; };
  C.surTable = () => C.ou === 'table';

  /* s'il allait entrer dans un wagon, il reste où il était ; trop longtemps : il bondit ailleurs */
  const noter = () => ({ x: C.position.x, y: C.position.y, z: C.position.z, lacet, tangage, phase, pose: copier(pose), pieds: pieds.map((f) => [f.x, f.y, f.z]) });
  const rendre = (N) => { Object.assign(C.position, { x: N.x, y: N.y, z: N.z }); lacet = N.lacet; tangage = N.tangage; phase = N.phase; pose = N.pose; pieds.forEach((f, i) => { f.x = N.pieds[i][0]; f.y = N.pieds[i][1]; f.z = N.pieds[i][2]; f.de = null; }); marche = 0; };
  const un = (dt) => {
    C.t += dt;
    const dehors = C.ou !== 'panier' || script.length > 0, avant = dehors && !enVol ? noter() : null, k0 = avant ? gene(C.volumes()) : 0;
    if (C.ou === 'panier' && !script.length) { poser(forcee > 0 ? 'ronron' : 'boule', forcee > 0 ? 3 : 1); regard = forcee > 0 ? 'oeil' : null; if ((prochaine -= M.reglages.saison === 'hiver' ? dt * .4 /* il neige : la chaufferette d'abord */ : dt) <= 0) { if (GR.atelier && GR.atelier.occupe && GR.atelier.occupe() && prochaine > -60) { /* jamais au milieu d'un tracé : il attend */ } else lancer(opt.gestes ? opt.gestes[C.stats.visites % opt.gestes.length] : null); } }
    if (script.length) { if (!etape) etape = script[0]; if (etape(dt)) { script.shift(); etape = null; } }
    if (forcee > 0) forcee -= dt;
    glisser(pose, but, 1 - Math.exp(-vitPose * dt));
    /* les pattes : en appui elles ne bougent pas ; en l'air elles vont se reposer devant */
    PATTES.forEach((p, i) => { const f = pieds[i], q = p.avant ? pose.av : pose.ar;
      if (marche) { const u = (phase + p.dec) % 1; if (u < APPUI) { f.de = null; f.leve = 0; } else { const s = (u - APPUI) / (1 - APPUI); if (!f.de) f.de = [f.x, f.y, f.z]; const w = monde(q[0] + FOULEE * (APPUI * .5 + (1 - s) * (1 - APPUI)), 0, q[2] * p.c * .85); const k = doux(s); f.x = mel(f.de[0], w[0], k); f.z = mel(f.de[2], w[2], k); f.y = mel(f.de[1], w[1], k) + sin(PI * s) * (p.avant ? 3.4 : 2.8); f.leve = sin(PI * s); } }
      else { const w = monde(q[0], q[1], q[2] * p.c), k = 1 - Math.exp(-7 * dt), ecart = hyp(w[0] - f.x, w[2] - f.z); f.leve = min(1, ecart / 7); f.x = mel(f.x, w[0], k); f.z = mel(f.z, w[2], k); f.y = mel(f.y, w[1], k) + min(ecart, 6) * dt * 3; f.de = null; } });
    leverQueue(dt);
    if (avant && !enVol) { const k1 = gene(C.volumes()); if (k1 > .05 && k1 > k0 + .02) { rendre(avant); bloque += dt; regard = 'train'; } else bloque = max(0, bloque - dt * .5);
      if ((k0 > 1.5 || bloque > 2.5) && !(etape && etape.bond)) { /* coincé contre un wagon : un bond vers une place libre */ bloque = 0; const P_ = C.position; let q = null; for (let d = 18; d < 90 && !q; d += 12) for (let a_ = 0; a_ < 8 && !q; a_++) { const x = P_.x + cos(a_ * PI / 4) * d, z = P_.z + sin(a_ * PI / 4) * d, y = C.ou === 'table' ? sol(x, z) : 0; if (!occupe(x, y + 9, z, 17) && (C.ou !== 'table' || (abs(x) < 108 && abs(z) < 55 && G.type('table', x, z) === 0))) q = { x, y, z }; } if (q) { etape = sauter(q.x, q.y, q.z, 30); etape.bond = true; script.unshift(etape); C.stats.bonds = (C.stats.bonds || 0) + 1; } } }
    R.gardes = dehors ? C.volumes().concat(reserve ? [reserve] : []) : null; if (dehors) retenir(); else { reserve = null; enVol = false; }
    /* la tasse qui tombe, puis qu'on repose */
    if (tasse.tombe) { tasse.vy -= 260 * dt; tasse.y += tasse.vy * dt; tasse.z += tasse.vz * dt; tasse.rz += dt * 7; if (tasse.y <= 0) { tasse.y = 0; tasse.tombe = false; tasse.t = 60; } } else if (tasse.t > 0) { if ((tasse.t -= dt) <= 0) { tasse.x = 62; tasse.z = 62; tasse.y = sol(62, 62); tasse.rz = 0; } }
    /* le regard : la tête suit */
    let cy = 0, cp = 0, o = null; const P = C.position;
    if (regard === 'train') { const v = trainProche(P.x, P.z); if (v) o = [v.x, v.y + 4, v.z]; } else if (regard === 'oeil') { const e = V && V.camera && V.camera.oeil; o = e ? [e.x, e.y, e.z] : [P.x, P.y + 90, P.z + 160]; } else if (regard) o = regard;
    if (o) { const h = monde(pose.t[0], pose.t[1], 0); cy = borne(tour(atan2(-(o[2] - h[2]), o[0] - h[0]) - lacet + pose.rond * pose.t[0] / 30), -1.35, 1.35); cp = borne(atan2(o[1] - h[1], hyp(o[0] - h[0], o[2] - h[2])), -.7, .6); }
    gy += (cy - gy) * (1 - Math.exp(-3.5 * dt)); gp += (cp - gp) * (1 - Math.exp(-3.5 * dt));
    C.humeur = forcee > 0 ? 'ronron' : marche ? 'curieux' : HUMEUR[C.geste] || 'curieux';
    if (C.geste === 'viaduc' && pose.yeux < .4) C.humeur = 'dort';
  };

  C.pas = (dt) => { GR.vie.vehicules(M, R, veh); reste = min(reste + dt, .2); let n = 0; while (reste >= 1 / 60) { un(1 / 60); reste -= 1 / 60; n++; } if (V && n) dessin(); };
  C.etat = () => ({ lacet, tangage, pose, pieds, regard: [gy, gp], tasse, boite });
  replanter();

  /* les points de la queue (monde), pour le dessin et pour l'encombrement */
  const queue = () => { const p = pose, t = C.t, hx = p.h[0], hy = p.h[1] + (marche ? sin(phase * PI * 4) * .35 : 0), q = p.q, Q = [monde(hx - 4.6, hy + 1.2, 0)]; let x = hx - 4.6, y = hy + 1.2, z = 0, az = 0;
    const amp = q[3] * (forcee > 0 ? .3 : 1); for (let i = 1; i <= 9; i++) { let el = q[0] + q[1] * i * (i > 5 && !marche ? 1 : .8) - (q[0] > .8 && i < 3 ? .25 : 0); if (q[0] > .8 && i > 6) el += (i - 6) * .22; az += q[2] + sin(t * q[4] - i * .5) * amp * (i / 9); x -= cos(el) * cos(az) * 3.1; z -= cos(el) * sin(az) * 3.1; y += sin(el) * 3.1; if (i < 4 && q[0] < .5) y -= (y - 2.2) * .5; y = max(2, y); const w = monde(x, y, z); w[1] += leveQ[i]; Q.push(w); } return Q; };
  const leverQueue = (dt) => { const Q = queue(); for (let i = 1; i <= 9; i++) { const w = Q[i], nu = w[1] - leveQ[i]; let h = 0; for (const v of veh) if (dedans(w[0], v.y + 4, w[2], 5, v) > 0 && nu < v.y + 12 && nu > v.y - 6) h = max(h, v.y + 12 - nu); leveQ[i] = h > leveQ[i] ? min(h, leveQ[i] + 60 * dt) : max(h, leveQ[i] - 18 * dt); } };
  /* la place que prend le chat : des boules (monde), corps, tête, pattes, queue */
  C.volumes = () => { const L = [], p = pose, mettre = (w, r, n) => L.push({ x: w[0], y: w[1], z: w[2], r, n });
    mettre(monde(p.h[0], p.h[1], 0), 5.6, 'corps'); mettre(monde((p.h[0] + p.p[0]) / 2, (p.h[1] + p.p[1]) / 2, 0), 6, 'corps'); mettre(monde(p.p[0], p.p[1], 0), 5.8, 'corps'); mettre(monde(p.t[0], p.t[1], 0), 5.8, 'tete');
    for (const f of pieds) if (!f.coup) mettre([f.x, f.y + 1.5, f.z], 2.2, 'patte'); const Q = queue(); for (let i = 2; i < Q.length; i += 2) mettre(Q[i], 2.2, 'queue'); return L; };

  /* ═════════ le corps : un maillage refait à chaque image ═════════ */
  const MAXV = 2600, pos = new Float32Array(MAXV * 3), nor = new Int8Array(MAXV * 4), col = new Uint8Array(MAXV * 4), IA = [], IB = [];
  let nv = 0, premier = true;
  const ROUX = [240, 140, 48], FONCE = [196, 96, 30], CREME = [255, 238, 208], ROSE = [246, 148, 164], VERT = [196, 226, 70], NUIT = [40, 30, 42], BLANC = [255, 252, 244];
  const sommet = (x, y, z, nx, ny, nz, c) => { const i = nv++, l = 127 / (hyp(nx, ny, nz) || 1); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor[i * 4] = nx * l; nor[i * 4 + 1] = ny * l; nor[i * 4 + 2] = nz * l; col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; return i; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /* un boudin le long de points, rayons rx (flanc) et ry (dessus) ; teinte(anneau, sin) */
  const boudin = (P, rx, ry, n, teinte, haut, I) => { const base = nv; I = I || IA; let S = null; for (let k = 0; k < P.length; k++) { const T = unit([0, 1, 2].map((j) => P[min(k + 1, P.length - 1)][j] - P[max(k - 1, 0)][j])); let s = croix(T, haut || [0, 1, 0]); if (hyp(...s) < .25 && S) s = S; s = unit(s); if (S && s[0] * S[0] + s[1] * S[1] + s[2] * S[2] < 0) s = [-s[0], -s[1], -s[2]]; S = s; const U = croix(s, T);
      for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = cos(a), q = sin(a), p = P[k], c_ = teinte(k, q, c); sommet(p[0] + s[0] * c * rx[k] + U[0] * q * ry[k], p[1] + s[1] * c * rx[k] + U[1] * q * ry[k], p[2] + s[2] * c * rx[k] + U[2] * q * ry[k], s[0] * c / (rx[k] + .01) + U[0] * q / (ry[k] + .01), s[1] * c / (rx[k] + .01) + U[1] * q / (ry[k] + .01), s[2] * c / (rx[k] + .01) + U[2] * q / (ry[k] + .01), c_); } }
    if (premier) for (let k = 0; k < P.length - 1; k++) for (let i = 0; i < n; i++) { const a = base + k * n + i, b = base + k * n + (i + 1) % n; I.push(a, a + n, b + n, a, b + n, b); } };
  /* une boule étirée dans un repère (X, U, S) */
  const boule = (c, X, U, rx, ry, rz, n, m, teinte, I) => { const P = [], a = [], b = []; for (let j = 0; j <= m; j++) { const th = -PI / 2 + j / m * PI, k = sin(th) * rx, r = max(.02, cos(th)); P.push([c[0] + X[0] * k, c[1] + X[1] * k, c[2] + X[2] * k]); a.push(r * rz); b.push(r * ry); }
    const base = nv; I = I || IA; const S = unit(croix(X, U)), Uu = croix(S, X); for (let j = 0; j <= m; j++) { const th = -PI / 2 + j / m * PI, r = cos(th), t = sin(th); for (let i = 0; i < n; i++) { const w = i / n * PI * 2, co = cos(w), si = sin(w), p = P[j]; sommet(p[0] + S[0] * co * a[j] + Uu[0] * si * b[j], p[1] + S[1] * co * a[j] + Uu[1] * si * b[j], p[2] + S[2] * co * a[j] + Uu[2] * si * b[j], X[0] * t / rx + S[0] * co * r / rz + Uu[0] * si * r / ry, X[1] * t / rx + S[1] * co * r / rz + Uu[1] * si * r / ry, X[2] * t / rx + S[2] * co * r / rz + Uu[2] * si * r / ry, teinte(j, si, co)); } }
    if (premier) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = base + j * n + i, q = base + j * n + (i + 1) % n; I.push(p, p + n, q + n, p, q + n, q); } };
  const triangle = (a, b, c, couleur) => { const N = croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), i = nv; for (const p of [a, b, c]) sommet(p[0], p[1], p[2], N[0], N[1], N[2], couleur); for (const p of [a, c, b]) sommet(p[0], p[1], p[2], -N[0], -N[1], -N[2], couleur); if (premier) IB.push(i, i + 1, i + 2, i + 3, i + 4, i + 5); };
  const spline = (P, n) => { const out = []; for (let i = 0; i <= n; i++) { const u = i / n * (P.length - 1), k = min(P.length - 2, u | 0), t = u - k, p0 = P[max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[min(P.length - 1, k + 2)]; out.push(p1.map((v, j) => .5 * (2 * v + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * v + 4 * p2[j] - p3[j]) * t * t + (3 * v - p0[j] - 3 * p2[j] + p3[j]) * t * t * t))); } return out; };
  /* deux os : le coude ou le genou part du côté de « vers » */
  const coude = (A, B, L1, L2, vers) => { let d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = hyp(...d) || .01; const u = [d[0] / l, d[1] / l, d[2] / l]; l = borne(l, abs(L1 - L2) + .1, L1 + L2 - .05); const a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), h = sqrt(max(0, L1 * L1 - a * a)); const k = vers[0] * u[0] + vers[1] * u[1] + vers[2] * u[2], n = unit([vers[0] - u[0] * k, vers[1] - u[1] * k, vers[2] - u[2] * k]); return [A[0] + u[0] * a + n[0] * h, A[1] + u[1] * a + n[1] * h, A[2] + u[2] * a + n[2] * h]; };

  const corps = () => {
    nv = 0; const t = C.t, p = pose, sommeil = 1 - p.yeux, souffle = 1 + sin(t * (p.yeux < .3 ? 1.7 : 2.6)) * (.018 + .03 * sommeil * (p.yeux < .1 ? 1 : 0));
    const cx = cos(lacet), sx = sin(lacet), avant = [cx, 0, -sx], droite = [sx, 0, cx];
    /* omoplates et hanches qui roulent à la marche, comme un chat qui avance tête basse */
    const roule = marche ? sin(phase * PI * 4) : 0, houle = marche ? sin(phase * PI * 2) * 1.1 : 0;
    const hx = p.h[0], hy = p.h[1] + roule * .35, ax = p.p[0], ay = p.p[1] - roule * .35, tx = p.t[0], ty = p.t[1] + roule * .2;
    const nu = [[hx - 5.4, hy - .4, 0], [hx - 2.5, hy + .2, houle * .3], [hx + 1.5, hy + .2, houle * .5], [mel(hx, ax, .52), mel(hy, ay, .5) + p.dos - .6, 0], [ax - 1, ay + .1, -houle * .5], [ax + 3.2, ay + .6, -houle * .4], [mel(ax, tx, .7), mel(ay, ty, .68), 0], [tx - 1.2, ty - .8, 0]].map((q) => monde(...q));
    const S = spline(nu, 14), RY = [.6, 4.4, 5.6, 5.9, 5.7, 5.6, 5.8, 6, 6.1, 5.9, 5.3, 4.4, 4, 4, 3.8], RX = RY.map((r, k) => r * (k > 9 ? 1.02 : .96));
    boudin(S, RX.map((r) => r * souffle), RY.map((r) => r * souffle), 12, (k, q, c) => (q < -.62 || (k > 8 && k < 12 && q < -.1 && abs(c) < .75) ? CREME : q > .25 && (k === 3 || k === 5 || k === 7) ? FONCE : ROUX));
    /* la tête */
    const th = monde(tx, ty, 0), cap = lacet - p.rond * tx / 30 + gy, pi_ = p.bec + gp + (p === pose ? sin(t * .7) * .03 : 0), lappe = but === POSES.boire ? max(0, sin(t * 9)) : 0;
    const X = [cos(cap) * cos(pi_), sin(pi_), -sin(cap) * cos(pi_)], Zt = [sin(cap), 0, cos(cap)], Y = croix(Zt, X); th[1] += lappe * .5;
    const H = (x, y, z) => [th[0] + X[0] * x + Y[0] * y + Zt[0] * z, th[1] + X[1] * x + Y[1] * y + Zt[1] * z, th[2] + X[2] * x + Y[2] * y + Zt[2] * z];
    boule(th, X, Y, 5.4, 5.4, 6.3, 12, 8, (j, q, c) => (j <= 7 && j >= 4 && q < -.45 ? CREME : j >= 5 && q > .55 && abs(c) < .2 ? FONCE : ROUX));
    for (const s of [-1, 1]) boule(H(4.3, -2, s * 1.35), X, Y, 1.9, 1.75, 1.9, 8, 5, () => CREME, IB);
    boule(H(4.2, -3.3, 0), X, Y, 1.5, 1.1, 1.7, 7, 4, () => CREME, IB);
    boule(H(6.15, -1.05, 0), X, Y, .5, .55, .95, 6, 3, () => ROSE, IB);
    boule(lappe > .3 ? H(5.6, -3.6 - lappe * 1.4, 0) : H(2, -1.5, 0), X, Y, 1.1, .45, .8, 6, 3, () => ROSE, IB);
    const clin = (t % 5.3 < .18 ? .08 : 1) * (regard === 'oeil' && t % 7 < 1.1 ? 1 - sin(min(1, (t % 7) / 1.1) * PI) * .9 : 1), o = borne(p.yeux * clin, 0, 1);
    for (const s of [-1, 1]) { const e = H(4.55, .75, s * 2.55); if (o > .22) { boule(e, X, Y, .95, 1.55 * o, 1.45, 8, 4, () => VERT, IB); boule(H(5.38, .75, s * 2.5), X, Y, .28, 1.18 * o, .4 + .45 * (but === POSES.tapi ? 1 : 0), 7, 4, () => NUIT, IB); boule(H(5.66, .75 + .5 * o, s * 2.2), X, Y, .14, .25 * o, .25, 5, 3, () => BLANC, IB); } else { boule(H(5.05, .5, s * 2.55), X, Y, .35, .22, 1.5, 8, 4, () => NUIT, IB); boule(H(5.05, .5, s * 2.5), X, Y, .14, .1, .4, 7, 4, () => NUIT, IB); boule(H(4.9, .9, s * 2.55), X, Y, .14, .1, .2, 5, 3, () => ROUX, IB); }
      const vib = max(0, sin(t * .9 + s * 2) - .96) * 18 + (but === POSES.tapi ? -.4 : 0), bas = H(-.6, 3.6, s * 3.6), pointe = H(-1.1 - abs(vib) * .5, 9 - max(0, -vib), s * (5.3 + vib * .5));
      boudin([H(-.6, 2.8, s * 3.3), bas, [(bas[0] + pointe[0]) / 2, (bas[1] + pointe[1]) / 2, (bas[2] + pointe[2]) / 2], pointe], [2.6, 2.4, 1.3, .08], [1.5, 1.35, .7, .06], 7, () => ROUX, X);
      triangle(H(.95, 4, s * 2.1), H(.95, 4, s * 4.9), H(.1, 7.6, s * 4.85), ROSE);
      for (let k = 0; k < 3; k++) { const a = H(5.2, -1.7 - k * .45, s * 2.4), b = H(4.4, -1.2 - k * 1.25, s * 8.8); triangle(a, H(5.2, -1.95 - k * .45, s * 2.4), b, BLANC); } }
    /* la queue : elle dit l'humeur */
    const Q = queue();
    boudin(Q, [2.1, 2.2, 2.25, 2.25, 2.2, 2.15, 2.1, 2, 1.75, .5], [2.1, 2.2, 2.25, 2.25, 2.2, 2.15, 2.1, 2, 1.75, .5], 9, (k) => (k >= 8 ? CREME : k === 3 || k === 5 || k === 7 ? FONCE : ROUX));
    /* les quatre pattes */
    PATTES.forEach((pa, i) => { const f = pieds[i]; let w = [f.x, f.y, f.z]; if (f.coup) { const v = f.vers || monde(20, 5, pa.c * 2); w = w.map((k, j) => mel(k, v[j], f.coup)); w[1] += sin(PI * f.coup) * 3; const E = monde(ax - .5, ay - 1.6, pa.c * 3.5), d = [w[0] - E[0], w[1] - E[1], w[2] - E[2]], l = hyp(...d); if (l > 17) w = E.map((k, j) => k + d[j] * 17 / l); }
      const A = monde(pa.avant ? ax - .5 : hx - .3, (pa.avant ? ay : hy) - 1.6, pa.c * 3.5), talon = pa.avant ? [w[0] - avant[0] * .5, w[1] + 2, w[2] - avant[2] * .5] : [w[0] + avant[0] * p.talon[0], w[1] + p.talon[1], w[2] + avant[2] * p.talon[0]];
      const K = coude(A, talon, pa.avant ? 8.6 : 8.8, pa.avant ? 8.4 : 8.8, pa.avant ? [-avant[0] + droite[0] * pa.c * .15, -.1, -avant[2] + droite[2] * pa.c * .15] : [avant[0] + droite[0] * pa.c * .35, .15, avant[2] + droite[2] * pa.c * .35]);
      const mi = (a, b, k) => a.map((v, j) => mel(v, b[j], k));
      boudin([A, mi(A, K, .55), K, mi(K, talon, .6), talon, [w[0], w[1] + 1.1, w[2]]], pa.avant ? [3, 2.6, 2.05, 1.65, 1.55, 1.6] : [3.3, 3.5, 2.3, 1.6, 1.35, 1.5], pa.avant ? [3.2, 2.7, 2.05, 1.65, 1.55, 1.6] : [4.2, 4.1, 2.6, 1.6, 1.35, 1.5], 8, (k) => (k >= 4 ? CREME : !pa.avant && k === 2 ? FONCE : ROUX), avant);
      const plie = f.coup ? f.coup : f.leve, ang = -plie * (f.coup ? -.9 : .8), Xp = [avant[0] * cos(ang), sin(ang), avant[2] * cos(ang)], Yp = [-avant[0] * sin(ang), cos(ang), -avant[2] * sin(ang)], c = [w[0] + avant[0] * .9, w[1] + 1.25, w[2] + avant[2] * .9];
      boule(c, Xp, Yp, 2.5, 1.45, 2.1, 8, 4, () => CREME);
      const sous = (x_, y_, z_) => [c[0] + Xp[0] * x_ + Yp[0] * y_ + droite[0] * z_, c[1] + Xp[1] * x_ + Yp[1] * y_ + droite[1] * z_, c[2] + Xp[2] * x_ + Yp[2] * y_ + droite[2] * z_];
      boule(sous(-.35, -1.25, 0), Xp, Yp, .9, .35, 1.05, 5, 2, () => ROSE, IB); for (let k = 0; k < 4; k++) { const x_ = .95 + (k === 1 || k === 2 ? .4 : 0), z_ = (k - 1.5) * .85; triangle(sous(x_ - .4, -1.45, z_ - .35), sous(x_ - .4, -1.45, z_ + .35), sous(x_ + .45, -1.2, z_), ROSE); } });
  };

  /* ── branchement au rendu ── */
  let geo = null, os = null, mesh = null;
  const preparer = () => { const T = R0.THREE; corps(); premier = false;
    const attr = (A, n, norme) => { const a = new T.BufferAttribute(A, n, norme); a.setUsage(T.DynamicDrawUsage); return a; };
    const P = attr(pos, 3), N = attr(nor, 4, true), K = attr(col, 4, true), Z = new T.BufferAttribute(new Uint8Array(MAXV * 4), 4, true), faire = (index) => { const g = new T.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normale', N); g.setAttribute('trait', N); g.setAttribute('couleur', K); g.setAttribute('matiere', Z); g.setIndex(index); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); return g; };
    geo = [faire(IA.concat(IB)), faire(IA)]; const m = [new T.Mesh(geo[0], V.mats.fixe), new T.Mesh(geo[1], V.mats.fixeTrait), new T.Mesh(geo[0], V.mats.ombre)]; for (const q of m) { q.frustumCulled = false; q.matrixAutoUpdate = false; } m[0].renderOrder = 2.6; m[1].renderOrder = 2.7; V.scene.add(m[0], m[1]); V.sceneOmbreM.add(m[2]); mesh = m;
    C.triangles = (IA.length * 2 + IB.length) / 3; C.sommets = nv; C.attr = [P, N, K];
    const Mo = V.mobile, objet = (cle, fab) => { const f = GR.vie.sobre(GR.forme()); fab(f); const o = Mo.os(); Mo.mettre(cle, { solide: f.fin(), os: o }); Mo.cacher(o); return o; };
    os = { tasse: objet('vie:tasse', (f) => { f.cylindre(2.2, 2.7, 4.6, { cotes: 12, couleur: '#f4f0e8', brille: .5 }); f.cylindre(2.74, 2.76, 1, { y: 3, cotes: 12, couleur: '#3f7fc0', trait: false }); f.cylindre(2.3, 2.3, .1, { y: 4.62, cotes: 12, couleur: '#a8703c', trait: false }); f.tore(1.4, .4, { x: -2.9, y: 2.4, axe: 'z', couleur: '#f4f0e8', cotes: 9 }); }),
      boite: objet('vie:carton', (f) => { f.boite(25, .5, 19, { couleur: '#b98a52' }); for (const s of [-1, 1]) { f.boite(25, 8, .6, { z: s * 9.5, couleur: '#cf9f62' }); f.boite(.6, 8, 19, { x: s * 12.5, couleur: '#c29256' }); f.boite(7, .4, 19, { x: s * 15.6, y: 6.6, rz: -s * .42, couleur: '#d9ab6e' }); } f.boite(9, 2.2, .2, { x: -3, y: 3, z: 9.9, couleur: '#f0dfc0', trait: false }); f.boite(5, .7, .1, { x: -3, y: 3.8, z: 10.1, couleur: '#c8443c', trait: false }); }) };
  };
  const dessin = () => { if (!V.mobile || !R0.THREE) return; if (!geo) preparer(); else corps(); for (const a of C.attr) { a.needsUpdate = true; }
    const Mo = V.mobile; if (tasse.y === 76 && !tasse.tombe && tasse.t <= 0 && C.ou !== 'table') tasse.y = sol(tasse.x, tasse.z); Mo.poser(os.tasse, GR.matrice({ x: tasse.x, y: tasse.y + (tasse.rz ? 2.5 : 0), z: tasse.z, rx: tasse.rz, rz: tasse.rz * .4 }));
    if (boite.vu) Mo.poser(os.boite, GR.matrice({ x: boite.x, y: boite.y, z: boite.z })); else Mo.cacher(os.boite); };
  tasse.y = sol(tasse.x, tasse.z);
  return C;
};
if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);

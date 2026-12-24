/* Le Blob · la matière du monstre : la gélatine de bl-gel.c à toutes les tailles, dans un bourg de solides (tourne dans le travailleur).
 * La gelée calculée est toujours la même masse de 260 cm³ ; un seul nombre, l'échelle s = cbrt(volume / 260), la rapporte au bourg.
 * Elle a donc exactement la consistance de celle de la table, à 40 comme à 2 000 cm³. Tout ce qui entre et sort d'ici est en centimètres du bourg. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  BL.gelPlus = function (g, o) {
    const { W, F, I, S, O, OP, OMAX } = g.brut, V0 = g.brut.volume, MX = 120, MZ = 75, NC = MX * MZ, NB = 6, NL = 8, e0 = g.e, D = g.reglages;
    const haut = F(24, NC * NB), dist = F(25, NC * NB), But = F(26, NB * 8), lots = F(28, NL * 16), Rep = F(29, 48), Riv = F(30, 8), Obj = F(31, OMAX * 4), plaf = F(32, NC), points = F(13, 8192 * 4), tenu = null;
    const x = g.x, y = g.y, z = g.z, lot = new Uint8Array(W.memory.buffer, W.adr(27), 8192);
    let s = Math.cbrt((o.volumeMonstre || 40) / V0), sV = s, solides = [], defs = [], evts = [], ids = [], prochain = 1, version = 1, morceaux = [], tempsV = 0;
    W.poser(12, 1); W.poser(13, s); g.regler(Object.assign({ demiL: 60 / s, demiP: 37.5 / s, conduite: 900, vie: 0.6, gravite: 450 }, o.reglagesMonstre));

    /* --- les solides et la carte des hauteurs (une case par centimètre) --- */
    const poserSolides = () => { solides.slice(0, 128).forEach((q, i) => { const a = q.angle || 0; S.set([q.type === 'cylindre' ? 1 : 0, q.x / s, q.y / s, q.z / s, (q.type === 'cylindre' ? q.r : q.l / 2) / s, q.h / 2 / s, (q.p || 0) / 2 / s, Math.cos(a), Math.sin(a), 0, 0, 0], i * 12); }); W.poser(2, Math.min(128, solides.length)); };
    const toit = new Float32Array(NC), libre = new Float32Array(NC);
    const carte = () => { toit.fill(0); libre.fill(99); for (let b = 0; b < MZ; b++) for (let a = 0; a < MX; a++) { const X = a + 0.5 - 60, Z = b + 0.5 - 37.5, c = a + MX * b; if (X > Riv[0] && X < Riv[1] && Z > Riv[6] && !(Riv[5] > 0.5 && Z > Riv[3] && Z < Riv[4])) toit[c] = Riv[2]; }
      for (const q of solides) { const cy = q.type === 'cylindre', rx = cy ? q.r : q.l / 2, rz = cy ? q.r : q.p / 2, h = q.y + q.h / 2, bas = q.y - q.h / 2, m = 0.35; for (let b = Math.max(0, Math.floor(q.z - rz - m + 37.5)); b <= Math.min(MZ - 1, Math.floor(q.z + rz + m + 37.5)); b++) for (let a = Math.max(0, Math.floor(q.x - rx - m + 60)); a <= Math.min(MX - 1, Math.floor(q.x + rx + m + 60)); a++) { const X = a + 0.5 - 60 - q.x, Z = b + 0.5 - 37.5 - q.z; if (cy ? Math.hypot(X, Z) > rx + m : Math.abs(X) > rx + m || Math.abs(Z) > rz + m) continue; const c = a + MX * b; toit[c] = Math.max(toit[c], h); libre[c] = Math.min(libre[c], bas < 0.4 ? 0 : bas); } } for (let c = 0; c < NC; c++) plaf[c] = libre[c] > 0.5 ? libre[c] : 99; /* un mur plein n’est pas une porte basse */ version++; };
    /* ce qu'un morceau peut faire selon son volume : hauteur qu'il lui faut sous une porte, hauteur qu'il sait grimper */
    const force = (v) => (v < 150 ? [0.9, 1.5] : v < 600 ? [2.4, 2] : v < 1800 ? [3.7, 2.5] : [4.6, 3]); /* il ne grimpe plus les façades : il les contourne */ g.brut.force = force;

    /* --- distance au but en suivant rues, murs et toits (Dijkstra sur la carte) --- */
    const tas = new Int32Array(NC * 6), cleT = new Float32Array(NC * 6); let nt = 0; const mettre = (c, k) => { let i = nt++; while (i) { const p = (i - 1) >> 1; if (cleT[p] <= k) break; tas[i] = tas[p]; cleT[i] = cleT[p]; i = p; } tas[i] = c; cleT[i] = k; }, oter = () => { const c = tas[0], k = cleT[--nt], u = tas[nt]; let i = 0; for (;;) { let f = 2 * i + 1; if (f >= nt) break; if (f + 1 < nt && cleT[f + 1] < cleT[f]) f++; if (cleT[f] >= k) break; tas[i] = tas[f]; cleT[i] = cleT[f]; i = f; } tas[i] = u; cleT[i] = k; return c; };
    const VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
    let seconde = false; const chemin = (k, but, vol, depuis) => { const grimpe = force(vol)[1], besoin = k === NB - 1 || but.rentre ? 0.9 : force(vol)[0] /* pour rentrer, la matière passe partout où elle est passée */, H = haut.subarray(k * NC, k * NC + NC), Dk = dist.subarray(k * NC, k * NC + NC); for (let c = 0; c < NC; c++) { H[c] = libre[c] >= besoin ? Math.min(0, toit[c]) : toit[c]; Dk[c] = 1e6; }
      const ca = Math.max(0, Math.min(MX - 1, Math.floor(but.x + 60))), cb = Math.max(0, Math.min(MZ - 1, Math.floor(but.z + 37.5))); let c0 = ca + MX * cb;
      const base = depuis ? H[Math.max(0, Math.min(MX - 1, Math.floor(depuis[0] + 60))) + MX * Math.max(0, Math.min(MZ - 1, Math.floor(depuis[1] + 37.5)))] : 0;
      if (H[c0] > Math.max(0, base) + grimpe || (but.auSol && H[c0] > 0.5)) { let m = 1e9; for (let b = 0; b < MZ; b++) for (let a = 0; a < MX; a++) { const c = a + MX * b, d = (a - ca) ** 2 + (b - cb) ** 2; if (d < m && H[c] < (but.auSol ? 0.5 : Math.max(0, base) + grimpe)) { m = d; c0 = c; } } }
      nt = 0; Dk[c0] = 0; mettre(c0, 0); while (nt) { const k0 = cleT[0], c = oter(); if (k0 > Dk[c] + 1e-4) continue; const a = c % MX, b = (c - a) / MX; for (const [da, db, l] of VOIS) { const A = a + da, B = b + db; if (A < 0 || B < 0 || A >= MX || B >= MZ) continue; const q = A + MX * B, dh = H[c] - H[q]; if (dh > grimpe) continue; if (da && db && (Math.abs(H[A + MX * b] - H[q]) > 0.6 || Math.abs(H[a + MX * B] - H[q]) > 0.6)) continue; const d = k0 + l * (H[q] < -0.5 ? 1.8 : H[q] > 1.5 ? 1.15 : 1) + (dh > 0 ? dh * 1.3 : -dh * 0.25); if (d < Dk[q] && nt < NC * 6 - 1) { Dk[q] = d; mettre(q, d); } } }
      /* le but est derrière une porte trop basse ou un mur trop haut : au plus près de ce qu'il peut atteindre */
      if (depuis && !seconde) { const d0 = Math.max(0, Math.min(MX - 1, Math.floor(depuis[0] + 60))) + MX * Math.max(0, Math.min(MZ - 1, Math.floor(depuis[1] + 37.5))); if (Dk[d0] >= 1e6) { seconde = true; chemin(k, { x: depuis[0], z: depuis[1] }, vol, null); let m = 1e9, q = d0; for (let b = 0; b < MZ; b++) for (let a = 0; a < MX; a++) { const c = a + MX * b, d = (a - ca) ** 2 + (b - cb) ** 2; if (Dk[c] < 150 && H[c] < 0.5 && d < m) { m = d; q = c; } } chemin(k, { x: q % MX + 0.5 - 60, z: Math.floor(q / MX) + 0.5 - 37.5 }, vol, null); seconde = false; return; } }
      for (let t = 0; t < 12; t++) { let n = 0; for (let b = 0; b < MZ; b++) for (let a = 0; a < MX; a++) { const c = a + MX * b; if (Dk[c] < 1e6) continue; let m = 1e6; if (a) m = Math.min(m, Math.abs(Dk[c - 1])); if (a < MX - 1) m = Math.min(m, Math.abs(Dk[c + 1])); if (b) m = Math.min(m, Math.abs(Dk[c - MX])); if (b < MZ - 1) m = Math.min(m, Math.abs(Dk[c + MX])); if (m < 1e6) { Dk[c] = -(m + 3); n++; } } for (let c = 0; c < NC; c++) if (Dk[c] < 0) Dk[c] = -Dk[c]; if (!n) break; }
      for (let c = 0; c < NC; c++) if (Dk[c] >= 1e6) Dk[c] = 200; };

    /* --- ordres --- */
    const ordres = [], places = Array.from({ length: NB }, () => ({ cle: '', lot: 0 }));
    g.ville = (l, riv) => { solides = l; if (riv) Riv.set(riv); poserSolides(); carte(); };
    /* buts : [{lot: id | 0 pour tous, x, y, z, vitesse, force, auSol}] ; valables jusqu'au prochain ordre */
    g.mener = (l) => { ordres.length = 0; for (const q of l || []) if (ordres.length < NB - 1) ordres.push(q); };
    const vol = (q) => q[0] * (e0 * s) ** 3, bas = () => { /* le morceau de chacun, puis son but */ for (let k = 0; k < NB; k++) But[8 * k] = 0; for (let k = 0; k < NL; k++) lots[16 * k + 9] = -1; const n = stats[10] | 0;
      ordres.forEach((q, k) => { let L = -1; if (q.lot) L = ids.indexOf(q.lot); else L = n ? 0 : -1; if (L < 0 || L >= n) return; const v = vol(lots.subarray(16 * L)), cle = [Math.round(q.x / 0.7), Math.round(q.z / 0.7), force(v)[1], version, q.auSol ? 1 : 0, q.rentre ? 1 : 0].join(); const p = places[k]; if (p.cle !== cle && refaits < 1) { p.cle = cle; chemin(k, q, v, [lots[16 * L + 1], lots[16 * L + 3]]); refaits++; } if (!p.cle) return; But.set([1, q.x, q.y || 0, q.z, q.vitesse || 3.5, q.force || 1, q.rentre ? 1 : 0], 8 * k); if (q.lot) lots[16 * L + 9] = k; else for (let j = 0; j < n; j++) if (lots[16 * j + 9] < 0) lots[16 * j + 9] = k; }); };
    /* la carte du retour : distance au cœur du plus gros morceau, refaite quand il a avancé d'un centimètre et demi */
    let coeur = null; const retour = () => { if (!(stats[10] > 0) || refaits) return; const X = lots[1], Z = lots[3], v = vol(lots), f = force(v)[1]; if (coeur && Math.hypot(X - coeur.x, Z - coeur.z) < 1.5 && coeur.f === f && coeur.v === version) return; coeur = { x: X, z: Z, f, v: version }; chemin(NB - 1, coeur, v, null); W.poser(15, 1); refaits++; };
    let refaits = 0; const stats = g.stats;
    g.repousser = (l) => { l = (l || []).slice(0, 8); l.forEach((q, i) => Rep.set([q.x, q.z, q.r, (q.force || 1) * 900, q.froid ? 1 : 0, 0], i * 6)); W.poser(14, l.length); };
    g.volume = (v) => { sV = Math.cbrt(Math.max(30, v) / V0); };
    const echelle = (t) => { const d = 1 / t - 1 / s, n = g.n, nb = stats[10] | 0; for (let i = 0; i < n; i++) { const q = 16 * Math.min(lot[i] & 7, Math.max(0, nb - 1)); x[i] += lots[q + 1] * d; z[i] += lots[q + 3] * d; y[i] += Math.max(-1, lots[q + 10] < 1e8 ? lots[q + 10] : 0) * d; }
      const r = s / t; for (let i = 0; i < OMAX; i++) for (let k = 0; k < 3; k++) O[i * 20 + k] *= r; s = t; W.poser(13, s); g.regler({ demiL: 60 / s, demiP: 37.5 / s }); poserSolides(); defs.forEach((q, i) => q && formes(i)); };

    /* --- les choses à avaler : 24 places --- */
    const formes = (i) => { const q = defs[i], [l, h, p] = q.dims.map((v) => v / 2 / s), k = i * 32; if (q.forme === 'disque') OP.set([1, 0, 0, 0, l, h, 0, 0], k); else if (q.forme === 'boule') OP.set([0, 0, 0, 0, l, 0, 0, 0], k); else OP.set([2, 0, 0, 0, l, h, p, 0], k); O[i * 20 + 16] = 1; O[i * 20 + 17] = q.forme === 'boule' ? l : Math.hypot(l, h, p); O[i * 20 + 19] = (q.flotte || 1) / s; };
    /* q : {dims, forme, x, y, z, q, densite, flotte, peut, lourd, avale} ou null */
    g.chose = (i, q) => { if (!q) { defs[i] = null; O[i * 20 + 15] = 0; return; } defs[i] = q; O.set([q.x / s, q.y / s, q.z / s, 0, 0, 0, ...(q.q || [0, 0, 0, 1]), 0, 0, 0, q.densite || 1.2, q.avale || 0, 1], i * 20); O[i * 20 + 18] = 0; Obj[4 * i] = q.peut ? 1 : 0; Obj[4 * i + 1] = q.lourd || 0; formes(i); W.poser(3, OMAX); };
    g.chosePeut = (i, peut, flotte) => { Obj[4 * i] = peut ? 1 : 0; if (peut) Obj[4 * i + 1] = 0; if (flotte && defs[i]) { defs[i].flotte = flotte; O[i * 20 + 19] = flotte / s; } };
    g.jeter = (i, u, v, w) => { O.set([u / s, v / s, w / s], i * 20 + 3); O[i * 20 + 14] = 0; Obj[4 * i] = 0; };
    g.trancher = (X, Z, dx, dz) => { const l = Math.hypot(dx, dz) || 1; W.couper(X / s, 0, Z / s, dx / l, 0, dz / l, 1e3); };
    const doigt = g.doigt; g.presser = (id, r) => doigt(id, r ? { origine: r.origine.map((v) => v / s), direction: r.direction, axe: r.axe } : null);
    g.effrayer = (f) => W.secouer((Math.random() - 0.5) * 30 * f, 24 * f, (Math.random() - 0.5) * 30 * f);
    g.placer = (X, Z, Y = 0, id = 0) => { const n = g.n, k = Math.max(0, id ? ids.indexOf(id) : 0), seul = id && (stats[10] | 0) > 1, a = lots[16 * k + 1] / s, b = lots[16 * k + 3] / s; for (let i = 0; i < n; i++) { if (seul && (lot[i] & 7) !== k) continue; x[i] += X / s - a; z[i] += Z / s - b; y[i] += Y / s; } };

    /* --- suivre les morceaux d'une image à l'autre --- */
    let tour = 0, nAvant = 0, vus = {}; const suivre = () => { const n = stats[10] | 0, nouveaux = [], pris = new Set(); for (let k = 0; k < n; k++) { const q = lots.subarray(16 * k, 16 * k + 11); let m = 1e9, id = 0; for (const a of morceaux) { if (pris.has(a.id)) continue; const d = Math.hypot(a.x - q[1], a.z - q[3]) + 3 * Math.abs(Math.log(a.n / q[0])); if (d < m) { m = d; id = a.id; } } if (!id || (m > 6 + 4 * s && k)) id = prochain++; pris.add(id); nouveaux.push({ id, n: q[0], x: q[1], y: q[2], z: q[3], x0: q[4], x1: q[5], z0: q[6], z1: q[7], haut: q[8], bas: q[10], volume: vol(q), part: q[0] / g.n }); }
      const gros = nouveaux.filter((a) => a.part > 0.07).length; if (g.temps > 0.5) { if (gros > nAvant) { const a = nouveaux[Math.min(nouveaux.length - 1, 1)]; if (a) evts.push({ type: 'division', x: a.x, z: a.z }); } else if (gros < nAvant) evts.push({ type: 'fusion', x: nouveaux[0] ? nouveaux[0].x : 0, z: nouveaux[0] ? nouveaux[0].z : 0 }); } nAvant = gros; morceaux = nouveaux; ids = nouveaux.map((a) => a.id); };
    /* jamais dressé en colonne : aucun morceau ne monte plus haut qu'une part de sa plus petite largeur. Ce qui dépasse redescend
       doucement et s'étale ; en dessous de ce plafond, la matière n'est pas touchée. */
    const etaler = () => { const nb = Math.min(NL, stats[10] | 0); if (!nb) return; const plafond = [], n = g.n; for (let k = 0; k < nb; k++) { const q = 16 * k, L = Math.max(0, Math.min(lots[q + 5] - lots[q + 4], lots[q + 7] - lots[q + 6])), bas = lots[q + 10] < 1e8 ? Math.max(-1, lots[q + 10]) : 0; plafond[k] = (bas + Math.max(3 * e0 * s, 0.45 * L)) / s; }
      for (let i = 0; i < n; i++) { const h = plafond[Math.min(lot[i] & 7, nb - 1)], d = y[i] - h; if (d <= 0) continue; y[i] -= d * 0.3; if (g.vy[i] > 0) g.vy[i] = 0; } };
    g.brut.trames.push((dt) => { refaits = 0; tempsV += dt; if (Math.abs(sV / s - 1) > 0.002) echelle(s + (sV - s) * Math.min(1, dt * 2.6)); if (tour++ % 4 === 0) suivre(); bas(); retour(); etaler(); });
    const etat = g.etat; g.etat = () => { const r = etat(), P = r.points; for (let i = 0; i < P.length; i += 4) { P[i] *= s; P[i + 1] *= s; P[i + 2] *= s; } r.e *= s; for (let i = 0; i < r.bulles.length; i++) r.bulles[i] *= s; const b = new Float32Array(OMAX * 9); for (let i = 0; i < OMAX; i++) { const q = i * 20; b.set([O[q] * s, O[q + 1] * s, O[q + 2] * s, O[q + 6], O[q + 7], O[q + 8], O[q + 9], O[q + 14], O[q + 15]], i * 9); } r.objets = b; for (let i = 4; i < 8; i++) r.stats[i] *= s; r.echelle = s; r.volume = V0 * s ** 3; r.morceaux = morceaux; r.lot = lot.slice(0, r.n); r.evts = evts; evts = []; return r; };
    g.brut.interne = { get s() { return s; }, chemin, haut, dist, toit, libre, lots, But };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL;
})(typeof self !== 'undefined' ? self : globalThis);

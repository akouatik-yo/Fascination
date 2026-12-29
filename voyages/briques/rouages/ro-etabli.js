/* Le Temps des rouages — l’établi : un bac à sable sur une platine d’acier percée, bordure moulurée. Deux parties :
   1. RO.etabli.calcul, pur (essayable dans Node) : engrènements, arbres partagés, courroies, bielles, cames, rochets,
      échappement et balancier (période vraie 2π√(L/g)), ressorts, poids, manivelle, coincements. Module unique : 4 mm.
      (Extension du moteur, qui ne connaît ni manivelle, ni courroie, ni bielle.)
   2. la scène et les gestes, communs à « L'établi » et à « Réparer » (ro-reparer.js). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
(function () {
const PI = Math.PI, T = 2 * PI;
const E = (RO.etabli = RO.etabli || {});
const C = (E.calcul = {});
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mod = (x, n) => ((x % n) + n) % n, ecart = (a) => mod(a + PI, T) - PI;
const dir = (g) => [-Math.sin(g), Math.cos(g)], vers = (dx, dy) => Math.atan2(-dx, dy);
const copie = (o) => JSON.parse(JSON.stringify(o));
const LIM = (C.LIM = { x: 430, y: 215 });
const RE = (C.RE = 60), DPIV = 84; // rayon de la roue d'échappement, pivot du balancier au-dessus
C.came = (f) => Array.from({ length: 36 }, (_, i) => Math.round(f(i / 36)));
C.CAME = C.came((t) => 26 + 34 * Math.pow(Math.max(0, Math.cos(T * t)), 2));
C.periode = (L) => T * Math.sqrt(L / 9810);
C.rayon = (p) => { switch (p.t) { case 'roue': return 2 * p.n + 4; case 'ech': return RE; case 'came': return Math.max(...p.r); case 'levier': return 18; case 'balancier': return 30; case 'manivelle': return 62; case 'ressort': return 60; case 'poids': return 40; case 'volant': return 84; case 'ailettes': return 62; case 'cliquet': return 38; case 'aiguille': return 30; case 'moulin': return 80; case 'coucou': return 70; case 'musique': return 76; case 'danseuse': return 66; case 'lanterne': return 62; default: return 46; } };
const LIBRE = { levier: 1, balancier: 1, bielle: 1, courroie: 1 };
const cle = (p) => Math.round(p.x * 10) + ',' + Math.round(p.y * 10);
const piece = (C.piece = (et, id) => et.p.find((p) => p.i === id));

/* ---- fabrique d'une pièce ---- */
C.neuve = (et, t, o) => { const p = Object.assign({ i: (et.q = (et.q || 0) + 1), t, x: 0, y: 0, c: 0 },
  t === 'roue' ? { n: 24 } : t === 'ech' ? { n: 30 } : t === 'manivelle' ? { s: 1, v: 1.6 } : t === 'ressort' ? { s: 1, ch: 12 } : t === 'poids' ? { s: 1, ch: 10 } : t === 'balancier' ? { L: 248 } : t === 'came' ? { r: C.CAME.slice(), ph: 0 } : t === 'levier' ? { l: 140, a: PI / 2, bout: 'marteau' } : t === 'cliquet' ? { s: 1 } : t === 'bielle' ? { l: 180, rp: 34 } : t === 'courroie' ? { ra: 32, rb: 32, cr: 0 } : {}, o || {}); et.p.push(p); return p; };

/* ---- la simulation ---- */
C.creer = (et) => {
  const S = { et, evts: [], t: 0, serie: 0 };
  let arbres, parPiece, comps, leviers, doubles = [];
  S.resoudre = () => {
    const vieux = {}; if (parPiece) for (const [id, a] of parPiece) { const p = piece(et, id); if (p) vieux[id] = angleArbre(a) + (p.ph || 0); }
    const A = new Map(); parPiece = new Map();
    for (const p of et.p) if (!LIBRE[p.t]) { const k = cle(p); let a = A.get(k); if (!a) A.set(k, (a = { k, x: p.x, y: p.y, ps: [], adj: [], comp: null, r: 1, off: 0 })); a.ps.push(p); parPiece.set(p.i, a); }
    arbres = [...A.values()];
    const roues = et.p.filter((p) => p.t === 'roue'), serres = []; S.prises = [];
    for (let i = 0; i < roues.length; i++) for (let j = i + 1; j < roues.length; j++) { const p = roues[i], q = roues[j], a = parPiece.get(p.i), b = parPiece.get(q.i); if (a === b || p.c !== q.c) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y), voulu = 2 * (p.n + q.n); if (d > voulu + 1.6) continue;
      if (d < voulu - 1.6) { serres.push([p, q]); continue; }
      S.prises.push([p, q]); a.adj.push({ b, k: -p.n / q.n, p, q, dent: 1 }); b.adj.push({ b: a, k: -q.n / p.n, p: q, q: p, dent: 1 }); }
    for (const l of et.p) if (l.t === 'courroie') { const p = piece(et, l.a), q = piece(et, l.b), a = parPiece.get(l.a), b = parPiece.get(l.b); if (!a || !b || a === b) continue; const k = (l.cr ? -1 : 1) * l.ra / l.rb;
      a.adj.push({ b, k, p, q, l }); b.adj.push({ b: a, k: 1 / k, p: q, q: p, l }); }
    comps = [];
    const force = (a) => (a.ps.some((p) => p.t === 'manivelle') ? 0 : a.ps.some((p) => p.t === 'ressort' || p.t === 'poids') ? 1 : 2);
    for (const racine of arbres.slice().sort((a, b) => force(a) - force(b))) { if (racine.comp) continue;
      const c = { arbres: [racine], th: 0, w: 0, bloque: false, coupables: new Set(), sources: [], cliquets: [], volants: 0, ailettes: [], regul: null, bielles: [], doubles: [], casses: [], x: 0, secousse: 0 }; comps.push(c); racine.comp = c; racine.r = 1;
      const chemin = new Map(), ordre = [];
      for (let k = 0; k < c.arbres.length; k++) { const a = c.arbres[k]; for (const e of a.adj) { const r = a.r * e.k; if (!e.b.comp) { e.b.comp = c; e.b.r = r; chemin.set(e.b, { de: a, e }); c.arbres.push(e.b); ordre.push({ a, e }); }
        else if (Math.abs(e.b.r - r) > 1e-9 * Math.abs(r)) { if (!c.bloque) { c.bloque = true; c.coupables.add(e.p.i).add(e.q.i); for (let x of [a, e.b]) while (chemin.has(x)) { const h = chemin.get(x); c.coupables.add(h.e.p.i).add(h.e.q.i); x = h.de; } } } } }
      c.ordre = ordre; c.chemin = chemin; }
    for (const [p, q] of serres) for (const x of [p, q]) { const c = parPiece.get(x.i).comp; c.bloque = true; c.coupables.add(p.i).add(q.i); }
    for (const a of arbres) { const c = a.comp; for (const p of a.ps) {
      if (p.t === 'manivelle' || p.t === 'ressort' || p.t === 'poids') c.sources.push({ p, a });
      else if (p.t === 'cliquet') c.cliquets.push({ p, a }); else if (p.t === 'volant') c.volants++; else if (p.t === 'ailettes') c.ailettes.push({ p, a });
      else if (p.t === 'ech') { const b = et.p.find((q) => q.t === 'balancier' && Math.abs(q.x - p.x) < 4 && Math.abs(q.y - p.y - DPIV) < 4); if (b) c.regul = { p, a, b }; } } }
    /* calage : la racine reprend son angle, chaque roue menée tombe dans le creux de la menante */
    for (const c of comps) { const a0 = c.arbres[0], p0 = a0.ps.find((p) => vieux[p.i] !== undefined); a0.off = p0 ? vieux[p0.i] - (p0.ph || 0) : 0;
      for (const { a, e } of c.ordre) { const b = e.b; if (!e.dent) { const p = b.ps.find((q) => vieux[q.i] !== undefined); b.off = p ? vieux[p.i] - (p.ph || 0) : 0; continue; }
        const ta = angleArbre(a) + (e.p.ph || 0), ba = vers(b.x - a.x, b.y - a.y), bb = vers(a.x - b.x, a.y - b.y), ua = (ba - ta) * e.p.n / T, tb = bb - (0.5 - ua) * (T / e.q.n); b.off = tb - (e.q.ph || 0); }
      for (const { a, e } of c.ordre) { const casse = e.dent && (e.p.casse ? [e.p, a] : e.q.casse ? [e.q, e.b] : null); if (!casse) continue;
        const aval = c.arbres.filter((x) => { let y = x; while (c.chemin.has(y)) { if (y === e.b) return true; y = c.chemin.get(y).de; } return false; });
        const o = casse[1] === a ? e.b : a; c.casses.push({ p: casse[0], a: casse[1], vers: vers(o.x - casse[1].x, o.y - casse[1].y), aval }); } }
    leviers = et.p.filter((p) => p.t === 'levier').map((p) => { const L = { p, g: p.a, lift: 0, haut: false, came: null, bielle: null };
      const b = et.p.find((q) => q.t === 'bielle' && q.b === p.i), ab = b && parPiece.get(b.a);
      if (ab) { L.bielle = { l: b, a: ab, ph: piece(et, b.a).ph || 0 }; ab.comp.bielles.push(L); }
      else for (const q of et.p) if (q.t === 'came' && q.c === p.c) { const d = Math.hypot(q.x - p.x, q.y - p.y), R = Math.max(...q.r); if (d < p.l + R && d > p.l - R * 0.4) { L.came = { p: q, a: parPiece.get(q.i) }; break; } }
      return L; });
    doubles = []; for (const l of et.p) if (l.t === 'bielle') { const q = piece(et, l.b), a = parPiece.get(l.a), b = parPiece.get(l.b); if (!q || q.t !== 'roue' || !a || !b) continue; const D2 = { l, a, b, pa: piece(et, l.a).ph || 0, pb: q.ph || 0 }; doubles.push(D2); a.comp.doubles.push(D2); if (b.comp !== a.comp) b.comp.doubles.push(D2); }
    for (const L of leviers) poseLevier(L, 0);
    S.arbres = arbres; S.comps = comps; S.leviers = leviers; S.serie++;
    return S;
  };
  const angleArbre = (a) => a.r * a.comp.th + a.off;
  /* angle d'un levier : bielle (intersection de deux cercles) ou came (le bout repose sur le profil) */
  const coupe = (ax, ay, ra, bx, by, rb) => { const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); if (d < 1e-6 || d > ra + rb || d < Math.abs(ra - rb)) return null; const u = (d * d + ra * ra - rb * rb) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - u * u)), mx = ax + dx / d * u, my = ay + dy / d * u; return [[mx - dy / d * h, my + dx / d * h], [mx + dy / d * h, my - dx / d * h]]; };
  const proche = (p, sols, ref) => { let g = null; for (const s of sols) { const h = vers(s[0] - p.x, s[1] - p.y); if (g === null || Math.abs(ecart(h - ref)) < Math.abs(ecart(g - ref))) g = h; } return g; };
  const manetonDe = (b, th) => { const g = b.a.r * th + b.a.off + b.ph, d = dir(g); return [b.a.x + d[0] * b.l.rp, b.a.y + d[1] * b.l.rp]; };
  const atteint = (L, th) => { const m = manetonDe(L.bielle, th); return coupe(L.p.x, L.p.y, L.p.l * 0.6, m[0], m[1], L.bielle.l.l); };
  const poseLevier = (L) => { const p = L.p; let g = p.a;
    if (L.bielle) { const s = atteint(L, L.bielle.a.comp.th); if (s) g = proche(p, s, L.g); else g = L.g; }
    else if (L.came) { const q = L.came.p, a = L.came.a, rot = angleArbre(a) + (q.ph || 0); let h = L.g;
      for (let k = 0; k < 4; k++) { const d = dir(h), u = mod((vers(p.x + d[0] * p.l - q.x, p.y + d[1] * p.l - q.y) - rot) / T * 36, 36), i = Math.floor(u), f = u - i, r = q.r[i] * (1 - f) + q.r[(i + 1) % 36] * f; const s = coupe(p.x, p.y, p.l, q.x, q.y, r + 6); if (!s) { h = p.a; break; } h = proche(p, s, p.a); }
      g = h; }
    L.g = g; L.lift = ecart(g - p.a); };
  S.angle = (id) => { const a = parPiece.get(id); if (!a) { const L = leviers.find((l) => l.p.i === id); return L ? L.g : 0; } const p = piece(et, id); return angleArbre(a) + (p.ph || 0) + (a.comp.bloque || a.comp.cale ? 0.014 * Math.sin(a.comp.secousse * 90) * Math.min(1, Math.abs(a.r)) : 0); };
  S.levier = (id) => leviers.find((l) => l.p.i === id);
  S.compDe = (id) => { const a = parPiece.get(id); return a ? a.comp : null; };
  S.coupables = () => { const s = new Set(); for (const c of comps) { if (c.bloque) for (const x of c.coupables) s.add(x); if (c.cale) { for (const L of c.bielles) s.add(L.p.i).add(L.bielle.l.a); for (const D2 of c.doubles) s.add(D2.l.a).add(D2.l.b); } } return s; };
  S.balance = (b) => { const c = comps.find((c) => c.regul && c.regul.b === b); if (!c) return b.lache ? 0.1 * Math.sin(S.t * T / C.periode(b.L)) : 0; return 0.075 * Math.sin(PI * c.x + 0.3) * (c.marche ? 1 : 0.15); };
  const ech = (x) => (RO.moteur ? RO.moteur.roueEchappement(x) : Math.floor(x));
  /* deux bielles de même longueur, parties de deux roues : leur rencontre (toujours du même côté) */
  const rencontre = (D2, c, th) => { const bout = (a, ph) => { const d = dir(a.r * (a.comp === c ? th : a.comp.th) + a.off + ph); return [a.x + d[0] * D2.l.rp, a.y + d[1] * D2.l.rp]; }, A = bout(D2.a, D2.pa), B = bout(D2.b, D2.pb), s = coupe(A[0], A[1], D2.l.l, B[0], B[1], D2.l.l); return s && [A, B, s[0]]; };
  S.double = (id) => { const D2 = doubles.find((d) => d.l.i === id); return D2 ? rencontre(D2, D2.a.comp, D2.a.comp.th) : null; };
  /* vitesse voulue pour le premier arbre d'un groupe (rad/s) */
  const cible = (c) => { c.forces = []; c.manivelle = false; c.raison = '';
    const man = c.sources.filter((s) => s.p.t === 'manivelle' && !s.p.arret); let w = 0;
    if (man.length) { c.manivelle = true; w = man[0].p.v * man[0].p.s / man[0].a.r; for (const s of man) if (Math.abs(s.p.v * s.p.s / s.a.r - w) > 1e-6) { c.raison = 'contraire'; c.coupables.add(s.p.i).add(man[0].p.i); } }
    else { const f = c.sources.filter((s) => s.p.t !== 'manivelle' && s.p.ch > 1e-6); if (!f.length) return 0; c.forces = f; const sens = Math.sign(f[0].p.s * f[0].a.r);
      if (f.some((s) => Math.sign(s.p.s * s.a.r) !== sens)) { c.raison = 'contraire'; for (const s of f) c.coupables.add(s.p.i); }
      if (c.regul) w = sens * T / (c.regul.p.n * C.periode(c.regul.b.L) * Math.abs(c.regul.a.r));
      else { w = 2 / Math.abs(f[0].a.r); for (const x of c.ailettes) w = Math.min(w, 6 / Math.abs(x.a.r)); w = Math.min(w, 40 / Math.max(...c.arbres.map((a) => Math.abs(a.r)))) * sens; } }
    for (const q of c.cliquets) if (w && Math.sign(w * q.a.r) !== q.p.s) { c.raison = 'cliquet'; c.coupables.add(q.p.i); }
    return w; };
  S.pas = (dt) => { S.t += dt; const ev = S.evts;
    for (const c of comps) { let w = cible(c); c.secousse += dt;
      if (c.bloque || c.raison) { if (!c.arrete) { c.arrete = true; if (w || c.bloque) ev.push({ g: 'coince', t: S.t }); } c.cale = !c.bloque; c.w = 0; c.marche = false; if (c.cale) for (const x of c.coupables) if (!parPiece.has(x)) c.cale = true; continue; }
      c.arrete = false; let th;
      if (c.regul && !c.manivelle && c.forces.length) { const x0 = c.x; c.x += dt / (C.periode(c.regul.b.L) / 2); const k = Math.sign(w) * PI / (c.regul.p.n * Math.abs(c.regul.a.r)); th = c.th + k * (ech(c.x) - ech(x0)); c.w = w; if (Math.floor(c.x + 0.2) !== Math.floor(x0 + 0.2)) ev.push({ g: Math.floor(c.x) & 1 ? 'tac' : 'tic', t: S.t }); }
      else { if (c.regul) c.x += dt / (C.periode(c.regul.b.L) / 2); c.w += (w - c.w) * Math.min(1, dt / (0.1 + 1.2 * c.volants)); if (!w && Math.abs(c.w) < 0.02) c.w = 0; th = c.th + c.w * dt; }
      if ((c.bielles.length && !c.bielles.every((L) => atteint(L, th))) || (c.doubles.length && !c.doubles.every((D2) => rencontre(D2, c, th)))) { c.cale = true; c.w = 0; c.marche = false; continue; }
      c.cale = false; const d = th - c.th; c.th = th; c.marche = Math.abs(d) > 1e-7;
      for (const q of c.casses) { const g = angleArbre(q.a) + (q.p.ph || 0); if (Math.abs(ecart(g - q.vers)) < 1.15 * T / q.p.n) for (const a of q.aval) a.off -= a.r * d; }
      for (const s of c.forces) if (d) s.p.ch = Math.max(0, s.p.ch - Math.abs(s.a.r * d) / T); }
    for (const a of arbres) { const g = angleArbre(a); for (const p of a.ps) if (p.t === 'cloche' || p.t === 'musique') { const n = p.t === 'cloche' ? 1 : 8, k = Math.floor(g / (T / n)); if (a.vu !== undefined && k !== a.vu) ev.push({ g: 'note', t: S.t, i: p.i, k: mod(k, n) }); a.vu = k; } }
    for (const L of leviers) { poseLevier(L); const h = L.lift; /* un coup : le levier retombe après s'être levé */ if (L.haut) { L.pic = Math.max(L.pic, h); if (h < L.pic - 0.07) { L.haut = false; L.creux = h; ev.push({ g: 'coup', t: S.t, i: L.p.i, bout: L.p.bout }); } } else { L.creux = L.creux === undefined ? h : Math.min(L.creux, h); if (h > L.creux + 0.09) { L.haut = true; L.pic = h; } } }
    if (ev.length > 400) ev.splice(0, 200);
    return S;
  };
  return S.resoudre();
};

/* ---- ce qu'on mesure : on fait tourner une copie pendant quelques secondes ---- */
C.mesurer = (et, ids, secs, o) => { const s = C.creer(copie(et)), dt = 1 / 60, n = Math.round(secs * 60), depuis = Math.round(((o && o.apres) === undefined ? 1.5 : o.apres) * 60), M = { sim: s };
  const av = {}, res = {}; for (const id of ids) res[id] = { tours: 0, arret: 0, amp: [1e9, -1e9] };
  for (let i = 0; i < n; i++) { s.pas(dt); for (const id of ids) { const g = s.angle(id), q = res[id]; if (i > depuis) { const d = ecart(g - av[id]); q.tours += d; if (Math.abs(d) < 2e-4) q.arret++; q.amp[0] = Math.min(q.amp[0], ecart(g)); q.amp[1] = Math.max(q.amp[1], ecart(g)); } av[id] = g; } }
  const dur = (n - depuis - 1) * dt; for (const id of ids) { const q = res[id]; q.w = q.tours / dur; q.arret /= n - depuis - 1; const c = s.compDe(id); q.bloque = !!(c && (c.bloque || c.cale || c.raison)); M[id] = q; }
  M.evts = s.evts.filter((e) => e.t > depuis * dt); return M; };

/* ---- l'aimant : où tombe vraiment la pièce posée en (x, y) ---- */
C.aimant = (et, p, x, y, tol) => { tol = tol || 14; const autres = et.p.filter((q) => q !== p && q.t !== 'bielle' && q.t !== 'courroie'); x = borne(x, -LIM.x, LIM.x); y = borne(y, -LIM.y, LIM.y);
  const pres = (X, Y, t) => { let b = null, d = t; for (const q of autres) { const h = Math.hypot(q.x - X, q.y - Y); if (h < d) { d = h; b = q; } } return b; };
  if (p.t === 'balancier') { for (const q of autres) if (q.t === 'ech' && Math.hypot(q.x - x, q.y + DPIV - y) < tol * 3 + 20) return { x: q.x, y: q.y + DPIV, c: q.c, clic: q }; return { x, y, c: 3 }; }
  if (p.t === 'levier') { let b = null, d = tol * 2.5; for (const q of autres) if (q.t === 'came') { const D = Math.hypot(p.l, Math.min(...q.r) + 10), h = Math.abs(Math.hypot(q.x - x, q.y - y) - D); if (h < d) { d = h; b = { q, D }; } }
    if (b) { const g = Math.atan2(y - b.q.y, x - b.q.x), X = b.q.x + Math.cos(g) * b.D, Y = b.q.y + Math.sin(g) * b.D, a = vers(b.q.x - X, b.q.y - Y) + (x >= b.q.x ? -1 : 1) * Math.atan2(Math.min(...b.q.r) + 10, p.l); return { x: X, y: Y, c: b.q.c, a, clic: b.q }; }
    return { x, y, c: p.c }; }
  if (p.t === 'roue') for (const q of et.traces || []) if (Math.hypot(q.x - x, q.y - y) < tol * 2 && !autres.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 3)) return { x: q.x, y: q.y, c: q.c || 0, clic: q };
  const axe = pres(x, y, tol + 8); if (axe && axe.t !== 'levier' && axe.t !== 'balancier') { const pile = autres.filter((q) => cle(q) === cle(axe)); let c = Math.min(6, Math.max(...pile.map((q) => q.c)) + 1);
    if (p.t === 'roue') { /* un étage libre de cet arbre où elle trouve à s'engrener, sinon le premier libre au-dessus des roues */
      const pris = new Set(pile.map((q) => q.c)), ailleurs = autres.filter((q) => q.t === 'roue' && cle(q) !== cle(axe)), mord = (k) => ailleurs.some((q) => q.c === k && Math.abs(Math.hypot(q.x - axe.x, q.y - axe.y) - 2 * (p.n + q.n)) <= 1.6);
      const libres = [0, 1, 2, 3, 4, 5, 6].filter((k) => !pris.has(k)); const k = libres.find(mord); if (k !== undefined) c = k; else if (libres.length) c = libres[0]; }
    return { x: axe.x, y: axe.y, c, clic: axe, pile: true }; }
  if (p.t === 'roue') { const R = autres.filter((q) => q.t === 'roue'); let best = null;
    for (const q of R) { const d = Math.hypot(x - q.x, y - q.y), v = 2 * (p.n + q.n), h = Math.abs(d - v); if (h < tol && (!best || h < best.h)) best = { q, h, d, v }; }
    if (best) { const q = best.q, k = best.v / (best.d || 1); let X = q.x + (x - q.x) * k, Y = q.y + (y - q.y) * k, double = null;
      for (const r of R) { if (r === q || r.c !== q.c || cle(r) === cle(q)) continue; const v2 = 2 * (p.n + r.n); if (Math.abs(Math.hypot(X - r.x, Y - r.y) - v2) > tol) continue; const dx = r.x - q.x, dy = r.y - q.y, d = Math.hypot(dx, dy), u = (d * d + best.v * best.v - v2 * v2) / (2 * d), h2 = best.v * best.v - u * u; if (h2 < 0) continue; const h = Math.sqrt(h2), s = (X - q.x) * -dy + (Y - q.y) * dx > 0 ? 1 : -1; X = q.x + dx / d * u - dy / d * h * s; Y = q.y + dy / d * u + dx / d * h * s; double = r; break; }
      return { x: X, y: Y, c: q.c, clic: q, double }; } }
  /* seule : la première couche où elle ne heurte rien */
  const R = C.rayon(p); for (let c = 0; c < 6; c++) if (!autres.some((q) => q.c === c && q.t !== 'levier' && Math.hypot(q.x - x, q.y - y) < R + C.rayon(q) - 2)) return { x, y, c };
  return { x, y, c: 6 }; };
/* ---- la pièce TOUCHÉE dans le tiroir (et non portée) : elle va d'elle-même là où il se passe quelque chose.
   Roue : sur une trace libre (si on le permet), sinon contre une roue qui tourne. Manivelle, ressort, poids : sur une roue que rien n'entraîne.
   Un objet (danseuse, oiseau, hélice…) : sur un arbre qui tourne. p n'est pas encore rangée ; rend { x, y, c } ou null (rien d'évident). ---- */
const MOTEURS = { manivelle: 1, ressort: 1, poids: 1 }, OBJETS = { oiseau: 1, papillon: 1, danseuse: 1, lanterne: 1, helice: 1, aiguille: 1, cloche: 1, pinceau: 1, musique: 1, moulin: 1, coucou: 1, volant: 1, ailettes: 1 };
const LARGE = { danseuse: 74, lanterne: 70, helice: 72, moulin: 84, coucou: 96, musique: 80, cloche: 56, oiseau: 64, papillon: 74, levier: 30, manivelle: 62, ressort: 68, poids: 44, pinceau: 80, aiguille: 50 };
C.accrocher = (et, p, zone, traces) => { const z = zone || [-LIM.x, -LIM.y, LIM.x, LIM.y], autres = et.p.filter((q) => q !== p && q.t !== 'bielle' && q.t !== 'courroie');
  if (p.t === 'roue' && traces) for (const q of et.traces || []) if (!autres.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 3)) return { x: q.x, y: q.y, c: q.c || 0, trace: true };
  const dedans = { p: autres, q: et.q }, S = C.creer(copie(dedans)); for (let i = 0; i < 20; i++) S.pas(1 / 60);
  const vit = (id) => { const c = S.compDe(id); return !!(c && !c.bloque && !c.raison && Math.abs(c.w) > 1e-3); };
  const sur = (q) => autres.filter((o) => cle(o) === cle(q)), haut = (q) => Math.min(6, Math.max(...sur(q).map((o) => o.c)) + 1), ray = (o) => LARGE[o.t] || C.rayon(o);
  const roues = autres.filter((q) => q.t === 'roue');
  if (MOTEURS[p.t]) { const sec = (c) => !!c && !c.sources.some((s) => s.p.t === 'manivelle' || s.p.ch > 1e-6); /* rien ne l'entraîne, ou un ressort à plat */
    const q = roues.filter((r) => { const c = S.compDe(r.i); return sec(c) && !sur(r).some((o) => OBJETS[o.t] || (MOTEURS[o.t] && !(o.ch <= 1e-6))); }) /* un ressort à plat laisse la place */.sort((a, b) => b.n - a.n)[0] || roues.find((r) => sec(S.compDe(r.i)) && !sur(r).some((o) => MOTEURS[o.t])); return q ? { x: q.x, y: q.y, c: haut(q) } : null; }
  if (p.t === 'ech') { const q = autres.find((r) => (r.t === 'ressort' || r.t === 'poids') && !sur(r).some((o) => o.t === 'ech')); return q ? { x: q.x, y: q.y, c: haut(q) } : null; }
  if (p.t === 'balancier') { const q = autres.find((r) => r.t === 'ech' && !autres.some((o) => o.t === 'balancier' && Math.hypot(o.x - r.x, o.y - r.y - DPIV) < 4)); return q ? { x: q.x, y: q.y + DPIV, c: q.c } : null; }
  if (OBJETS[p.t]) { let best = null; for (const r of roues) { if (!vit(r.i) || sur(r).some((o) => OBJETS[o.t])) continue; let g = sur(r).some((o) => MOTEURS[o.t]) ? 1000 : 0; /* sur la manivelle, faute de mieux */ for (const o of autres) if (cle(o) !== cle(r) && o.t !== 'roue') g += Math.max(0, ray(o) + ray(p) - Math.hypot(o.x - r.x, o.y - r.y));
      if (!best || g < best.g) best = { x: r.x, y: r.y, c: haut(r), g }; } return best; }
  if (p.t !== 'roue') return null;
  let best = null; for (const q of roues) { if (!vit(q.i)) continue; const d = 2 * (p.n + q.n), R = 2 * p.n + 4;
    for (let k = 0; k < 24; k++) { const g = PI / 2 - T * k / 24, x = q.x + Math.cos(g) * d, y = q.y + Math.sin(g) * d; if (x < z[0] + R * 0.8 || x > z[2] - R * 0.8 || y < z[1] + R * 0.8 || y > z[3] - R * 0.8) continue;
      let gene = 0, non = false; for (const o of autres) { const h = Math.hypot(o.x - x, o.y - y); if (o.t !== 'roue') { /* ne pas se cacher derrière un manège ou un oiseau : on compte la place qu'on VOIT (au-dessus de l'arbre, au bout du levier) */
          const u = o.t === 'levier' ? dir(o.a) : [0, 0], k = o.t === 'levier' ? o.l : 0, hautain = o.t === 'danseuse' || o.t === 'lanterne' || o.t === 'cloche' ? 40 : 0; gene += Math.max(0, ray(o) + R - Math.hypot(o.x + u[0] * k - x, o.y + u[1] * k + hautain - y)) * (hautain || k ? 1.5 : 1); continue; }
        if (o === q || cle(o) === cle(q)) continue; if (o.t === 'roue') { if (o.c === q.c && h < 2 * (p.n + o.n) + 6) { non = true; break; } if (h < 3) { non = true; break; } gene += Math.max(0, R + 2 * o.n - h) * 0.4; } }
      if (non) continue; const note = gene * 3 + Math.hypot(x - (z[0] + z[2]) / 2, y - (z[1] + z[3]) / 2) * 0.15; if (!best || note < best.note) best = { x, y, c: q.c, note }; } }
  return best; };
C.poser = (et, p, x, y, tol) => { const a = C.aimant(et, p, x, y, tol); p.x = a.x; p.y = a.y; p.c = a.c; if (a.a !== undefined) p.a = a.a; return a; };

/* ---- montages d'exemple ---- */
const montage = (f) => { const et = { p: [], q: 0 }, n = (t, o) => C.neuve(et, t, o); f(n, et); return et; };
C.montage = montage;
C.EXEMPLES = [
  /* neuf pièces en ligne : à gauche l'hélice et le manège, au milieu la manivelle et la came, à droite l'oiseau qui bat des ailes */
  { nom: 'L’oiseau', f: () => montage((n, et) => { n('roue', { x: -90, y: -60, n: 16 }); n('manivelle', { x: -90, y: -60, c: 1, v: 2.8 }); n('roue', { x: 38, y: -60, n: 48 });
    n('came', { x: 38, y: -60, c: 1, r: C.came((t) => 36 + 14 * Math.cos(3 * T * t)) }); const L = n('levier', { l: 110, bout: 'oiseau' }); C.poser(et, L, 148, -40, 60);
    n('roue', { x: -186, y: -60, n: 32 }); n('danseuse', { x: -186, y: -60, c: 2 }); n('roue', { x: -346, y: -60, n: 48 }); n('helice', { x: -346, y: -60, c: 2 }); }) },
  { nom: 'Le sonneur', f: () => montage((n, et) => { n('ech', { x: -40, y: 40 }); n('roue', { x: -40, y: 40, c: 1, n: 12 }); n('balancier', { x: -40, y: 124, L: 248, c: 0 });
    n('roue', { x: -184, y: 40, n: 60, c: 1 }); n('poids', { x: -184, y: 40, c: 2, ch: 40, s: 1 }); n('aiguille', { x: -40, y: 40, c: 3 });
    n('came', { x: -40, y: 40, c: 2, r: C.came((t) => 30 + 32 * mod(t * 9, 1)) }); const L = n('levier', { l: 140, bout: 'marteau' }); C.poser(et, L, 110, 82, 80); }) },
  { nom: 'La rosace', f: () => montage((n) => { n('roue', { x: -170, y: -110, n: 20 }); n('manivelle', { x: -170, y: -110, c: 1, v: 4.5 }); const g = n('roue', { x: -50, y: -110, n: 40 }), h = n('roue', { x: 86, y: -110, n: 28 });
    n('bielle', { a: g.i, b: h.i, l: 190, rp: 46 }); }) },
  { nom: 'Le grand détour', f: () => montage((n) => { let x = -360, y = -100, z = 24, c = 0; n('roue', { x, y, n: z }); n('manivelle', { x, y, c: 1 }); n('aiguille', { x, y, c: 2 });
    for (const [k, g] of [[40, 0.7], [16, -0.35], [56, 0.45], [12, -0.6], [32, 0.3], [24, -0.7]]) { const d = 2 * (z + k); x += d * Math.cos(g); y += d * Math.sin(g); n('roue', { x, y, c, n: k }); z = k; }
    n('aiguille', { x, y, c: 1 }); }) }
];

/* ======================= la scène (navigateur) ======================= */
if (!RO.formes || typeof document === 'undefined') return;
const F = RO.formes, N = F.FINIS;
const mat = (M, m, f) => { M.mat = F.mat(m); M.fini = N[f] === undefined ? N.rond : N[f]; };
const plaque = (M, b, z0, z1, ch, fin) => F.plaque(M, b, z0, z1, fin > 0 ? ch : 0, 0);
const rond = (x, y, r, n) => F.cercle(r, n || 28, x, y);
const poly = (P) => (F.aire(P) < 0 ? P.slice().reverse() : P);
const oval = (x, y, a, b, rot, n) => { const c = Math.cos(rot || 0), s = Math.sin(rot || 0); return Array.from({ length: n || 32 }, (_, i) => { const g = T * i / (n || 32), u = Math.cos(g) * a, v = Math.sin(g) * b; return [x + u * c - v * s, y + u * s + v * c]; }); };
F.etabli = (M, o, fin) => o.dessin(M, Math.max(0, fin));
const vis = (M, x, y, z, r, fin) => F.vis(M, x, y, z, r, fin);
const moyeu = (M, z, r, fin) => { mat(M, 'acier', 'rond'); F.revolution(M, [[0, z + r * 0.7, 0], [r * 0.6, z + r * 0.6, 1], [r, z + r * 0.2, 0], [r, z, 0]], fin ? 24 : 12); };

/* les dessins, autour de l'origine ; z = milieu de la couche */
const D = {
  roue: (p) => ({ pas: 4, r: 2 * p.n + 5, dessin: (M, fin) => { const pig = p.n <= 14, o = { type: pig ? 'pignon' : 'roue', dents: p.n, module: 4, ep: pig ? 17 : 12, rayons: p.n < 22 ? 0 : p.n < 40 ? 4 : p.n < 70 ? 5 : 6, alesage: 6, matiere: pig ? 'acier' : p.n % 3 === 0 ? 'bronze' : 'laiton' };
    if (p.casse) { const P = F.denture(p.n, 4, fin), k = P.length / p.n, rf = 2 * p.n - 5.4; o.type = 'roue'; o.contour = P.map((q, i) => (i < k || i >= P.length - 1 ? [Math.min(q[0], rf), q[1]] : q)); }
    mat(M, o.matiere, 'rond'); (pig && !p.casse ? F.pignon : F.roue)(M, o, fin); moyeu(M, o.ep / 2, 8, fin); } }),
  ech: (p) => ({ pas: 4, r: RE + 2, dessin: (M, fin) => { mat(M, 'acier', 'rond'); F.piece(M, { type: 'echappement', dents: p.n, module: 2 * RE / p.n, ep: 7, rayons: 5, alesage: 6, forme: { r: RE } }, fin); moyeu(M, 3.5, 9, fin); } }),
  came: (p) => ({ pas: 3, r: Math.max(...p.r), dessin: (M, fin) => { mat(M, 'acier', 'soleil'); F.came(M, { ep: 12, alesage: 6, forme: { contour: p.r } }, fin); mat(M, 'acier-bleui', 'poli'); vis(M, 0, 17, 6, 6, fin); moyeu(M, 6, 10, fin); } }),
  levier: (p) => ({ pas: 3, r: p.l + 20, dessin: (M, fin) => { mat(M, 'bronze', 'trait'); const q = p.bout === 'marteau' || p.bout === 'oiseau'; F.pont(M, { points: [{ p: [0, 0], r: 17 }, { p: [0, p.l], r: 10 }].concat(q ? [{ p: [0, -p.l * (p.bout === 'oiseau' ? 0.95 : 0.7)], r: 8 }] : []), liens: q ? [[0, 1], [0, 2]] : [[0, 1]], ep: 8, taille: 0.55, fini: N.trait }, fin); mat(M, 'acier', 'poli'); F.vers(M, F.place(0, p.l, 0), () => F.revolution(M, [[0, 9, 0], [5, 8, 1], [7, 5, 0], [7, -7, 0]], 16)); vis(M, 0, 0, 4, 9, fin); } }),
  manivelle: () => ({ pas: 3, r: 66, dessin: (M, fin) => { mat(M, 'acier', 'trait'); plaque(M, [poly([[-12, 0], [-8, 54], [8, 54], [12, 0]])], -1, 7, 2, fin); plaque(M, [rond(0, 0, 17)], -3, 8, 2, fin); mat(M, 'noyer', 'tour'); F.vers(M, F.place(0, 54, 0), () => F.revolution(M, [[0, 48, 0], [9, 46, 0], [12, 38, 0], [10, 20, 0], [12, 12, 0], [8, 9, 0], [0, 8, 0]], fin ? 28 : 12)); vis(M, 0, 0, 8, 9, fin); } }),
  ressort: () => ({ pas: 3, r: 62, dessin: (M, fin) => { mat(M, 'laiton-vieux', 'rond'); F.anneau(M, { r: 60, r2: 51, ep: 14 }, fin); mat(M, 'laiton-vieux', 'perle'); plaque(M, [rond(0, 0, 52, 48)], -9, -6, 0, fin); mat(M, 'acier-bleui', 'poli'); F.lame(M, F.spirale(13, 49, 6, fin ? 36 : 14), 2.4, 9); mat(M, 'acier', 'rond'); plaque(M, [rond(0, 0, 13)], -6, 8, 2, fin); plaque(M, [[[-5, -5], [5, -5], [5, 5], [-5, 5]]], 8, 17, 1.5, fin); } }),
  tambour: () => ({ pas: 3, r: 40, dessin: (M, fin) => { mat(M, 'laiton', 'tour'); F.revolution(M, [[0, 10, 0], [38, 10, 0], [40, 8, 1], [40, 6, 0], [32, 5, -1], [32, -5, -1], [40, -6, 0], [40, -10, 1], [0, -10, 0]], fin ? 48 : 20); moyeu(M, 10, 12, fin); mat(M, 'acier-bleui', 'poli'); for (let k = 0; k < 3; k++) { const d = dir(T * k / 3); vis(M, d[0] * 23, d[1] * 23, 10, 4.5, fin); } } }),
  poidsM: () => ({ pas: 4, r: 60, dessin: (M, fin) => { mat(M, 'laiton', 'trait'); F.poids(M, { p: [0, 0], y: 0, r: 19, h: 56 }, fin); } }),
  balancier: (p) => ({ pas: 4, r: p.L * 0.82, dessin: (M, fin) => { mat(M, 'laiton', 'soleil'); const l = p.L * 0.66; F.balancier(M, { forme: { longueur: l, r: 30, tige: 4.5, ep: 9 } }, fin); } }),
  ancre: () => ({ pas: 3, r: 70, dessin: (M, fin) => { mat(M, 'acier', 'trait'); F.ancre(M, { r: 58, ep: 8 }, fin); vis(M, 0, 0, 7, 7, fin); } }),
  cliquet: () => ({ pas: 3, r: 34, dessin: (M, fin) => { mat(M, 'acier', 'rond'); F.piece(M, { type: 'rochet', dents: 14, module: 4.4, ep: 9, rayons: 0, alesage: 6, forme: { r: 31 } }, fin); moyeu(M, 4.5, 8, fin); } }),
  doigt: (p) => ({ pas: 3, r: 70, dessin: (M, fin) => { const s = p.s; mat(M, 'acier-bleui', 'poli'); plaque(M, [poly([[s * 62, 40], [s * 56, 50], [s * 20, 41], [-s * 1, 33], [s * 4, 30], [s * 24, 34]])], -4, 5, 2, fin); plaque(M, [rond(s * 58, 44, 10)], -5, 7, 2, fin); mat(M, 'acier', 'rond'); vis(M, s * 58, 44, 7, 6, fin); } }),
  volant: () => ({ pas: 4, r: 86, dessin: (M, fin) => { mat(M, 'bronze', 'tour'); F.anneau(M, { r: 84, r2: 68, ep: 20 }, fin); mat(M, 'acier', 'trait'); for (let k = 0; k < 3; k++) F.vers(M, F.tourne(T * k / 3), () => plaque(M, [[[-5, 8], [5, 8], [4, 69], [-4, 69]]], -4, 4, 1.5, fin)); plaque(M, [rond(0, 0, 14)], -7, 9, 2, fin); moyeu(M, 9, 9, fin); } }),
  ailettes: () => ({ pas: 3, r: 64, dessin: (M, fin) => { for (const s of [1, -1]) { mat(M, 'laiton', 'trait'); plaque(M, [poly([[-18, s * 16], [18, s * 16], [18, s * 62], [-18, s * 62]])], -1.5, 1.5, 0.6, fin); mat(M, 'acier', 'trait'); plaque(M, [poly([[-3, 0], [3, 0], [3, s * 22], [-3, s * 22]])], 1.5, 5, 0.6, fin); } moyeu(M, 4, 9, fin); } }),
  aiguille: () => ({ pas: 3, r: 100, dessin: (M, fin) => { mat(M, 'or', 'poli'); F.aiguille(M, { longueur: 96, ep: 4, forme: { genre: 'fleche', longueur: 96 } }, fin); vis(M, 0, 0, 4, 8, fin); } }),
  pendule: () => ({ pas: 3, r: 80, dessin: (M, fin) => { mat(M, 'email-blanc', 'poli'); plaque(M, [rond(0, 0, 50, 56)], -4, 4, 2, fin); mat(M, 'laiton', 'rond'); F.anneau(M, { r: 59, r2: 49, ep: 16 }, fin); mat(M, 'encre', 'mat'); for (let k = 0; k < 12; k++) F.vers(M, F.tourne(T * k / 12), () => plaque(M, [[[-1.6, k % 3 ? 40 : 35], [1.6, k % 3 ? 40 : 35], [1.6, 46], [-1.6, 46]]], 4, 5.5, 0, fin)); } }),
  trotteuse: () => ({ pas: 3, r: 50, dessin: (M, fin) => { mat(M, 'acier-bleui', 'poli'); F.aiguille(M, { longueur: 43, ep: 4, forme: { genre: 'fleche', longueur: 43 } }, fin); vis(M, 0, 0, 4, 7, fin); } }),
  cloche: () => ({ pas: 3, r: 120, dessin: (M, fin) => { mat(M, 'bronze', 'tour'); F.timbre(M, { p: [0, 100], r: 34 }, fin); mat(M, 'acier', 'trait'); F.tube(M, [[0, 98, 0], [0, 112, 0], [18, 120, -4], [40, 112, -10], [50, 90, -16], [50, 44, -16]], 4, 8, false); vis(M, 50, 44, -12, 8, fin); } }),
  goupille: () => ({ pas: 3, r: 66, dessin: (M, fin) => { mat(M, 'acier', 'poli'); plaque(M, [[[-3, 0], [3, 0], [3, 56], [-3, 56]]], -2, 2, 0.8, fin); plaque(M, [rond(0, 58, 8)], -4, 5, 2, fin); } }),
  oiseau: () => ({ pas: 3, r: 60, dessin: (M, fin) => { mat(M, 'laiton', 'satin'); plaque(M, [poly([[-52, 14], [-30, 6], [-18, -9], [2, -15], [20, -9], [29, 4], [31, 14], [46, 17], [30, 22], [24, 30], [14, 31], [8, 24], [2, 12], [-14, 10], [-34, 17], [-56, 30]])], -7, 7, 4, fin); mat(M, 'acier-bleui', 'poli'); vis(M, 19, 21, 7, 3.6, fin); mat(M, 'acier', 'trait'); plaque(M, [[[-3, -14], [0, -14], [0, -30], [-3, -30]]], -1, 2, 0.5, fin); plaque(M, [[[9, -12], [12, -12], [12, -30], [9, -30]]], -1, 2, 0.5, fin); } }),
  aile: (p) => ({ pas: 3, r: 50, dessin: (M, fin) => { mat(M, 'or', 'trait'); plaque(M, [poly([[6, 2], [-4, 9], [-22, 24], [-40, 45], [-36, 28], [-42, 31], [-34, 13], [-39, 14], [-22, -4], [-6, -6]])], 0, 4, 1.5, fin); mat(M, 'acier', 'rond'); vis(M, 0, 0, 4, 4, fin); } }),
  helice: () => ({ pas: 3, r: 74, dessin: (M, fin) => { for (let k = 0; k < 4; k++) F.vers(M, F.tourne(T * k / 4), () => { mat(M, 'noyer', 'trait'); plaque(M, [poly([[3, 14], [22, 22], [22, 74], [3, 76]])], -2, 2, 0.8, fin); mat(M, 'laiton', 'trait'); plaque(M, [[[-3, 0], [3, 0], [3, 76], [-3, 76]]], -1, 5, 0.8, fin); }); moyeu(M, 5, 10, fin); } }),
  danseuse: () => ({ pas: 3, r: 80, dessin: (M, fin) => { mat(M, 'or', 'tour'); F.vers(M, F.debout(0, 0, 0), () => { F.revolution(M, [[0, 24, 0], [5, 22, 0], [9, 10, 0], [22, -12, 0], [44, -34, 1], [46, -38, 0], [20, -32, -1], [5, -30, 0], [4, -52, 0], [14, -56, 0], [0, -58, 0]], fin ? 40 : 18); F.revolution(M, [[0, 46, 0], [4, 44, 0], [9, 38, 0], [9, 32, 0], [4, 26, 0], [3, 22, 0], [8, 18, 0], [3, 12, 0]], fin ? 28 : 12); }); mat(M, 'or', 'poli'); F.tube(M, [[-46, 46, 0], [-34, 26, 6], [-18, 18, 4], [-4, 18, 0], [4, 18, 0], [18, 18, -4], [34, 26, -6], [46, 46, 0]], 2.6, 8, false); } }),
  pinceau: () => ({ pas: 3, r: 90, dessin: (M, fin) => { mat(M, 'acier', 'trait'); plaque(M, [[[-5, 0], [5, 0], [3.5, 62], [-3.5, 62]]], 0, 6, 1.5, fin); mat(M, 'laiton', 'rond'); plaque(M, [[[-6, 58], [6, 58], [5, 72], [-5, 72]]], -1, 8, 2, fin); mat(M, 'encre', 'mat'); plaque(M, [poly([[-5, 72], [5, 72], [2, 84], [0, 90], [-2, 84]])], 0, 6, 2, fin); moyeu(M, 6, 9, fin); } }),
  papillon: (p) => ({ pas: 3, r: 80, dessin: (M, fin) => { const s = p.s; mat(M, 'email-nuit', 'poli'); plaque(M, [poly(oval(s * 34, 24, 34, 24, s * 0.6))], -1.5, 1.5, 0.8, fin); plaque(M, [poly(oval(s * 26, -22, 24, 18, -s * 0.5))], -1.5, 1.5, 0.8, fin); mat(M, 'or', 'poli'); for (const [x, y, r] of [[46, 34, 7], [32, 18, 4], [32, -28, 5]]) plaque(M, [rond(s * x, y, r, 16)], 1.5, 3, 0.6, fin); } }),
  corps: () => ({ pas: 3, r: 60, dessin: (M, fin) => { mat(M, 'bronze', 'tour'); plaque(M, [oval(0, -2, 6, 34)], -5, 6, 3, fin); plaque(M, [rond(0, 37, 8)], -4, 6, 3, fin); mat(M, 'or', 'poli'); for (const s of [1, -1]) { F.tube(M, [[s * 3, 43, 0], [s * 11, 60, 0], [s * 20, 66, 0]], 1.3, 6, false); plaque(M, [rond(s * 21, 66, 3, 10)], -2, 2, 1, fin); } } }),
  lanterne: () => ({ pas: 3, r: 80, dessin: (M, fin) => { mat(M, 'laiton', 'trait'); F.vers(M, F.debout(0, 0, 0), () => { F.revolution(M, [[0, 66, 0], [5, 62, 0], [4, 56, 0], [22, 48, 0], [44, 40, 1], [44, 36, 0], [0, 36, 0]], 6); F.revolution(M, [[0, -36, 0], [44, -36, 0], [44, -42, 1], [30, -48, 0], [0, -50, 0]], 6); }); for (let k = 0; k < 6; k++) { const g = T * k / 6, x = Math.cos(g) * 39, z = Math.sin(g) * 39; F.tube(M, [[x, -38, z], [x, 38, z]], 2.6, 8, false); } mat(M, 'huile', 'poli'); F.vers(M, F.debout(0, 0, 0), () => F.revolution(M, [[0, 16, 0], [8, 6, 0], [11, -6, 0], [7, -14, 0], [0, -16, 0]], 20)); } }),
  musique: () => ({ pas: 3, r: 66, dessin: (M, fin) => { mat(M, 'laiton', 'tour'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, 0, 0], () => F.revolution(M, [[0, 56, 0], [28, 56, 0], [30, 52, 1], [30, -52, 1], [28, -56, 0], [0, -56, 0]], fin ? 40 : 18)); mat(M, 'acier', 'poli'); for (let k = 0; k < 24; k++) { const x = -46 + (k * 37) % 93, g = T * (k % 8) / 8; plaque(M, [rond(x, 0, 0.1, 6)], 0, 0.1, 0, fin); F.tube(M, [[x, Math.cos(g) * 29, Math.sin(g) * 29], [x, Math.cos(g) * 36, Math.sin(g) * 36]], 2.2, 6, false); } } }),
  peigne: () => ({ pas: 3, r: 70, dessin: (M, fin) => { mat(M, 'acier', 'trait'); plaque(M, [[[-58, -66], [58, -66], [58, -50], [-58, -50]]], -4, 6, 2, fin); for (let k = 0; k < 14; k++) plaque(M, [[[-55 + k * 8, -52], [-49 + k * 8, -52], [-49 + k * 8, -34 + k * 0.2], [-55 + k * 8, -34 + k * 0.2]]], 0, 3, 0.6, fin); vis(M, -48, -58, 6, 5, fin); vis(M, 48, -58, 6, 5, fin); } }),
  tour: () => ({ pas: 3, r: 100, dessin: (M, fin) => { mat(M, 'laiton-vieux', 'satin'); plaque(M, [[[-46, -92], [46, -92], [24, 8], [-24, 8]]], -26, -14, 3, fin); mat(M, 'bronze', 'trait'); plaque(M, [poly([[-32, 4], [32, 4], [20, 26], [0, 36], [-20, 26]])], -16, -6, 3, fin); mat(M, 'noyer', 'trait'); plaque(M, [[[-13, -88], [13, -88], [13, -58], [7, -48], [-7, -48], [-13, -58]]], -14, -9, 2, fin); plaque(M, [rond(0, -28, 9, 20)], -14, -9, 2, fin); } }),
  maison: () => ({ pas: 3, r: 90, dessin: (M, fin) => { mat(M, 'noyer', 'trait'); plaque(M, [[[-52, -54], [52, -54], [52, 34], [0, 72], [-52, 34]], F.cercle(26, 32, 0, -2, -1)], -26, -14, 3, fin); mat(M, 'bronze', 'trait'); plaque(M, [poly([[-64, 30], [0, 78], [64, 30], [58, 24], [0, 67], [-58, 24]])], -16, -6, 2.5, fin); mat(M, 'laiton', 'rond'); F.anneau(M, { p: [0, -2], r: 31, r2: 26, ep: 4 }, fin); } }),
  rien: () => null
};
E.dessins = D;
E.outils = { mat, plaque, rond, poly, oval, vis, moyeu, dir, vers, borne };
E.matieres = { m: 'acier', f: 'satin', u: -0.45 };

/* la platine : acier perlé, quadrillage de trous fraisés, bordure moulurée en laiton sur un champ de noyer */
const rr = (w, h, r) => { const P = []; for (const [cx, cy, a] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2], [w - r, -h + r, 3]]) for (let i = 0; i <= 8; i++) { const g = a * PI / 2 + i / 8 * PI / 2; P.push([cx + Math.cos(g) * r, cy + Math.sin(g) * r]); } return P; };
const platine = () => ({ pas: 6, r: 640, dessin: (M, fin) => { const patine = (u0, v) => { for (let i = u0; i < M.U.length; i++) if (M.U[i] < 0.5) M.U[i] = v; };
  const q = E.matieres; mat(M, q.m, q.f); let u0 = M.U.length; plaque(M, [rr(474, 258, 40)], -40, -14, 5, fin); patine(u0, q.u);
  for (let x = -432; x <= 432; x += 54) for (let y = -216; y <= 216; y += 54) { mat(M, 'encre', 'mat'); F.face(M, [F.cercle(3.6, 18, x, y)], -13.85, 1); mat(M, 'acier', 'poli'); F.revolution(M, [[3.6, -13.9, 0], [4.6, -13.55, 1], [6.2, -14, 0]], 20, { x, y }); }
  mat(M, 'laiton', 'rond'); plaque(M, [rr(486, 270, 50), rr(473, 257, 39).reverse()], -40, -8, 4, fin); plaque(M, [rr(500, 284, 62), rr(486, 270, 50).reverse()], -40, -1, 4.5, fin);
  mat(M, 'noyer', 'trait'); plaque(M, [rr(524, 308, 80), rr(500, 284, 62).reverse()], -46, -14, 7, fin); mat(M, 'laiton', 'rond'); plaque(M, [rr(532, 316, 86), rr(524, 308, 80).reverse()], -46, -8, 2.2, fin);
  mat(M, 'acier-bleui', 'poli'); for (const x of [-455, -227, 0, 227, 455]) for (const y of [-241, 241]) vis(M, x, y, -13, 8, fin); } });
/* la place d'une pièce qui manque : la trace claire qu'elle a laissée, et son pivot nu */
/* la place d'une roue qui manque : son contour, en filigrane (le voile le fait luire) */
const dents = (x, y, r, n) => { const L = []; for (let k = 0; k < n; k++) for (const [a, h] of [[0.05, -4], [0.3, 3], [0.55, 3], [0.8, -4]]) { const g = T * (k + a) / n; L.push([x + Math.cos(g) * (r + h), y + Math.sin(g) * (r + h)]); } return L; };
const trace = (q) => ({ pas: 3, r: q.r + 6, dessin: (M, fin) => { mat(M, 'argent', 'satin'); if (q.r >= 40) F.tube(M, dents(0, 0, q.r - 2, Math.round(q.r / 2)).map((a) => [a[0], a[1], 0]), 0.9, fin > 0 ? 6 : 4, true); else F.anneau(M, { r: q.r + 2, r2: q.r - 1, ep: 1.2 }, fin); } });
const pivot = () => ({ pas: 2, r: 30, dessin: (M, fin) => { mat(M, 'acier', 'trait'); F.arbre(M, -14, 34, 6, fin); mat(M, 'laiton', 'rond'); F.anneau(M, { r: 14, r2: 6, ep: 8 }, fin); } });

E.ICONES = (() => { const s = (c) => '<svg viewBox="-20 -20 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' + c + '</svg>';
  const den = (n, r, h) => { let d = ''; for (let k = 0; k < n; k++) for (const [a, q] of [[0, r], [0.25, r + h], [0.5, r + h], [0.75, r]]) { const g = T * (k + a) / n; d += (d ? 'L' : 'M') + (Math.cos(g) * q).toFixed(1) + ' ' + (Math.sin(g) * q).toFixed(1); } return '<path d="' + d + 'Z"/>'; };
  return {
    roue: s(den(14, 12, 4) + '<circle r="4"/><path d="M0-4V-11M0 4v7M-4 0h-7M4 0h7"/>'), pignon: s(den(8, 7, 5) + '<circle r="2"/>'), manivelle: s('<circle cx="-4" cy="8" r="5"/><path d="M-1 5L9-8"/><rect x="5" y="-18" width="9" height="11" rx="3"/>'),
    ressort: s('<path d="M0 0a3 3 0 0 1 5 2a7 7 0 0 1-10 3a10 10 0 0 1 3-15a13 13 0 0 1 15 12"/><circle r="17"/>'), poids: s('<circle cx="0" cy="-12" r="6"/><path d="M5-10V0"/><rect x="0" y="0" width="10" height="17" rx="2"/>'), balancier: s('<path d="M-8-13q8-9 16 0M0-17V6"/><circle cy="11" r="6"/>'), ech: s('<path d="M0-16L3-9 14-8 10-2 15 6 7 7 5 15 0 10-9 13-8 5-16 0-9-4-11-12-3-10Z"/><circle r="2"/>'),
    came: s('<path d="M0-17C10-14 13-3 12 3A12 12 0 1 1-12 3C-13-3-10-14 0-17Z"/><circle cy="3" r="3"/>'), levier: s('<circle cx="-11" cy="10" r="5"/><path d="M-8 7L12-11"/><circle cx="14" cy="-13" r="3"/>'), bielle: s('<circle cx="-10" cy="8" r="6"/><circle cx="11" cy="-9" r="4"/><path d="M-10 5L10-12M-7 8L13-6"/>'), courroie: s('<circle cx="-9" cy="4" r="8"/><circle cx="11" cy="-4" r="5"/><path d="M-12-4L10-9M-6 12L13 1"/>'),
    cliquet: s('<path d="M-14 6L-3-4-4 6 8 0 5 10 16 7 10 16H-8Z"/><path d="M16-14L2-6"/><circle cx="16" cy="-14" r="2"/>'), volant: s('<circle r="16"/><circle r="11"/><path d="M0-11V11M-10 5L10-5M-10-5L10 5"/>'), ailettes: s('<rect x="-7" y="-18" width="14" height="13" rx="2"/><rect x="-7" y="5" width="14" height="13" rx="2"/><circle r="3"/>'),
    aiguille: s('<path d="M-12 12L10-10M10-10L2-8M10-10L8-2"/><circle cx="-8" cy="8" r="3"/>'), cloche: s('<path d="M-13 9C-7 5-10-12 0-12S7 5 13 9Z"/><path d="M0-12v-4M-3 13a3 3 0 0 0 6 0"/>'), oiseau: s('<path d="M-16-4Q-6 14 6 8Q12 5 10-4L17-7 9-10Q5-13 2-9Q0-1-6-2Z"/><path d="M-4 3Q-10-10-1-16Q0-7 2 2"/>'),
    danseuse: s('<circle cy="-13" r="3.5"/><path d="M0-9V-2M0-2L-11 11Q0 15 11 11ZM0 13v4M-13-13Q-7-4 0-5Q7-4 13-13"/>'), helice: s('<path d="M0 0L-4-16h8ZM0 0L16-4v8ZM0 0L4 16h-8ZM0 0L-16 4v-8Z"/>'), pinceau: s('<path d="M-14 16L2-2M0-6L6 0M2-8Q8-18 16-17Q16-9 8-2Z"/>') };
})();

/* ---- l'atelier : une platine, des pièces, les gestes. mode = { nom, tiroir:[{t,n?,qte?}], change(), haut(div), sauve } ---- */
let style = null;
E.atelier = (mode) => {
  const V = { mode, et: { p: [], q: 0 }, sim: null, items: [], sel: null, tenu: null, annul: [], lueur: 0 };
  let ui, haut, barre, tiroir, dessus, cx, cam = null, mot, tMot = 0, liens = null, gestes = new Map(), base, vueL = 0, vueH = 0;
  const el = (tag, parent, o) => { const e = document.createElement(tag); if (o) Object.assign(e, o); if (parent) parent.appendChild(e); return e; };
  const bouton = (parent, html, f, titre) => { const b = el('button', parent, { type: 'button' }); b.innerHTML = html; if (titre) b.setAttribute('aria-label', titre); if (RO.appui) RO.appui(b, f); else b.addEventListener('click', f); return b; };
  V.bouton = bouton;
  V.dire = (t, s) => { if (!mot) return; mot.textContent = t || ''; mot.style.opacity = t ? 1 : 0; clearTimeout(tMot); if (t) tMot = setTimeout(() => { if (mot) mot.style.opacity = 0; }, (s || 3) * 1000); };
  const son = (genre, force, hauteur) => RO.dire('son', { genre, force: force === undefined ? 0.5 : force, hauteur: hauteur || 1 });

  /* ---- caméra : toute la platine entre la barre du haut et le tiroir ---- */
  let zone = null;
  const cadrer = () => { const [zx0, zy0, zx1, zy1] = zone || [-492, -276, 492, 276], l = RO.lp, h = RO.hp; vueL = l; vueH = h; const fov = 0.42, tn = Math.tan(fov / 2), asp = l / h, m0 = 48, m1 = 54, incl = 0.2;
    const vx = (zx0 + zx1) / 2, faire = (d, vy) => ({ oeil: [vx, vy - Math.sin(incl) * d, Math.cos(incl) * d], vise: [vx, vy, 20], fov });
    let d = 2000, vy = (zy0 + zy1) / 2;
    for (let k = 0; k < 40; k++) { cam = faire(d, vy); const a = V.ecran(zx0, zy1, 0), b = V.ecran(zx1, zy0, 0), c = V.ecran(zx0, zy0, 0); const haut = a[1], bas = b[1], lg = Math.max(b[0] - a[0], -2 * (c[0] - l / 2), 2 * (b[0] - l / 2)); const f = Math.max(lg / (l - 128), (bas - haut) / (h - m0 - m1)); d *= Math.pow(f, 0.8); const pmm = h / (2 * d * tn); vy += ((m0 + h - m1) / 2 - (haut + bas) / 2) / pmm * 0.8; }
    cam = faire(d, vy); Object.assign(cam, { ouverture: 0, echelle: 130, zone: 640, studio: { c: [-40, 30, 40], e: 470, chaud: 0.25 } }); };
  const base3 = () => { const e = cam.oeil, v = cam.vise; let f = [v[0] - e[0], v[1] - e[1], v[2] - e[2]]; const n = Math.hypot(...f); f = f.map((q) => q / n); let r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; const m = Math.hypot(...r); r = r.map((q) => q / m); return { e, f, r, u: [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], tn: Math.tan(cam.fov / 2), asp: RO.lp / RO.hp }; };
  V.ecran = (x, y, z) => { const b = base3(), v = [x - b.e[0], y - b.e[1], z - b.e[2]], d = (w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2], k = d(b.f); return [(d(b.r) / (k * b.tn * b.asp) + 1) / 2 * RO.lp, (1 - d(b.u) / (k * b.tn)) / 2 * RO.hp, RO.hp / (2 * k * b.tn)]; };
  V.monde = (sx, sy, z) => { const b = base3(), a = (sx / RO.lp * 2 - 1) * b.tn * b.asp, c = (1 - sy / RO.hp * 2) * b.tn, d = [b.f[0] + b.r[0] * a + b.u[0] * c, b.f[1] + b.r[1] * a + b.u[1] * c, b.f[2] + b.r[2] * a + b.u[2] * c], k = (z - b.e[2]) / d[2]; return [b.e[0] + d[0] * k, b.e[1] + d[1] * k]; };
  const zc = (c) => 14 + 22 * c;

  /* ---- la scène : une entrée par pièce (et ses parties), placée par une matrice 3×4 ---- */
  const poserScene = () => { const it = [], ajoute = (id, des, f, p) => { if (!des) return; it.push({ id, des, f, p, m: new Float32Array(12) }); };
    const R = (m, x, y, z, g) => { const c = Math.cos(g || 0), s = Math.sin(g || 0); m.set([c, -s, 0, x, s, c, 0, y, 0, 0, 1, z]); };
    const Ry = (m, x, y, z, g, gz) => { const c = Math.cos(g), s = Math.sin(g), a = Math.cos(gz || 0), b = Math.sin(gz || 0); m.set([a * c, -b, a * s, x, b * c, a, b * s, y, -s, 0, c, z]); };
    const sim = V.sim, et = V.et, ang = (p) => V.sim.angle(p.i);
    ajoute('platine', platine(), (m) => R(m, 0, 0, 0));
    (et.traces || []).forEach((q, k) => { const pris = () => et.p.some((p) => p.t !== 'bielle' && p.t !== 'courroie' && Math.hypot(p.x - q.x, p.y - q.y) < 3); if (pris()) return; ajoute('trace' + k, trace(q), (m) => R(m, q.x, q.y, -13)); ajoute('pivot' + k, pivot(), (m) => R(m, q.x, q.y, 0)); });
    const axes = new Map(); for (const p of et.p) if (p.t !== 'bielle' && p.t !== 'courroie') { const k = cle(p), q = axes.get(k); if (!q || p.c > q.c) axes.set(k, p); }
    for (const [k, p] of axes) ajoute('axe' + k, { pas: 2, r: 30, dessin: (M, fin) => { mat(M, 'acier', 'trait'); const h = zc(p.c) + 15 + (p.t === 'balancier' ? 0 : 0); F.arbre(M, -14, h, 6, fin); mat(M, 'laiton', 'rond'); F.anneau(M, { r: 14, r2: 6, ep: 6 }, fin); } }, (m) => R(m, p.x, p.y, 0), p);
    for (const p of et.p) { const z = () => zc(p.c), id = 'p' + p.i;
      const tourne = (d, dz, f) => ajoute(id + (f || ''), d, (m) => R(m, p.x, p.y, z() + (dz || 0), ang(p)), p);
      const bout = (nom, ou, suf) => { /* ce qu'on accroche au bout d'un levier ou d'un arbre : ou() → { x, y, z, g, v } */
        if (nom === 'oiseau') { ajoute(id + 'o' + (suf || ''), D.oiseau(), (m) => { const q = ou(), e = q.e || 1; m.set([e, 0, 0, q.x, 0, e, 0, q.y + 26 * e, 0, 0, e, q.z + 16]); }, p); for (const k of [0, 1]) ajoute(id + 'a' + (suf || '') + k, D.aile({ s: k }), (m) => { const q = ou(), e = q.e || 1, a = q.v, c = Math.cos(a) * e, s = Math.sin(a) * e, f = k ? -1 : 1; m.set([c, -s * f, 0, q.x - (2 + 7 * k) * e, s, c * f, 0, q.y + 33 * e, 0, 0, e, q.z + 16 + (8 - 17 * k) * e]); }, p); }
        else if (nom === 'marteau') { ajoute(id + 'm', { pas: 3, r: 24, dessin: (M, fin) => { mat(M, 'bronze', 'tour'); F.boule(M, 0, 0, 0, 15, fin); } }, (m) => { const q = ou(); R(m, q.x, q.y, q.z + 4); }, p); }
        else if (nom === 'papillon') { ajoute(id + 'c', D.corps(), (m) => { const q = ou(); R(m, q.x, q.y + 10, q.z + 16, 0); }, p); for (const s of [1, -1]) ajoute(id + 'w' + s, E.ailes ? E.ailes(s) : D.papillon({ s }), (m) => { const q = ou(); Ry(m, q.x, q.y + 10, q.z + 18, -s * (0.15 + Math.min(1, Math.abs(q.v)) * 0.8)); }, p); } };
      if (E.jouets && E.jouets[p.t] && (p.t !== 'aiguille' || (p.cible && !p.temoin)) && E.jouets[p.t](p, { ajoute, ang: () => V.sim.angle(p.i), z, id, R, Ry, D, oiseau: (o, ou, k) => bout('oiseau', ou, k) })) continue;
      if (p.t === 'roue' || p.t === 'ech' || p.t === 'came') tourne(D[p.t](p));
      else if (p.t === 'manivelle' && p.temoin) ajoute(id, D.pendule(), (m) => R(m, p.x, p.y, z()), p);
      else if (p.t === 'aiguille' && p.temoin) tourne(D.trotteuse(), 6);
      else if (p.t === 'aiguille' || p.t === 'helice' || p.t === 'pinceau') tourne(D[p.t](p), p.t === 'aiguille' ? 6 : 8);
      else if (p.t === 'volant' || p.t === 'ailettes' || p.t === 'ressort' || p.t === 'manivelle') tourne(D[p.t](p));
      else if (p.t === 'cliquet') { tourne(D.cliquet(p)); ajoute(id + 'd', D.doigt(p), (m) => R(m, p.x, p.y, z() + 3), p); }
      else if (p.t === 'cloche') { ajoute(id, D.cloche(), (m) => R(m, p.x, p.y, z()), p); tourne(D.goupille(), 2, 'g'); }
      else if (p.t === 'poids') { tourne(D.tambour()); const chute = () => 60 + 130 * (1 - p.ch / (p.ch0 || (p.ch0 = Math.max(p.ch, 10)))); ajoute(id + 'k', D.poidsM(), (m) => R(m, p.x + 34 * p.s * -1, p.y - chute(), z()), p);
        ajoute(id + 'h', { pas: 2, r: 110, dessin: (M, fin) => { mat(M, 'acier', 'poli'); F.chaine(M, { p: [0, 0], y0: -100, y1: 0, maille: 6 }, fin); } }, (m) => { m.set([1, 0, 0, p.x - 34 * p.s, 0, chute() / 100, 0, p.y, 0, 0, 1, z()]); }, p); }
      else if (p.t === 'balancier') { const g = () => V.sim.balance(p); ajoute(id, D.balancier(p), (m) => R(m, p.x, p.y, -5, g()), p); ajoute(id + 'n', D.ancre(), (m) => R(m, p.x, p.y, z(), g() * 1.5), p); }
      else if (p.t === 'levier') { const L = () => V.sim.levier(p.i), ou = () => { const l = L(), d = dir(l.g); return { x: p.x + d[0] * p.l, y: p.y + d[1] * p.l, z: z(), g: l.g, v: l.lift * 4 }; };
        ajoute(id, D.levier(p), (m) => R(m, p.x, p.y, z(), L().g), p); if (p.bout === 'papillon') bout(p.bout, ou);
        if (p.bout === 'oiseau') { const perche = () => { const d = dir(L().g); return { x: p.x - d[0] * p.l * 0.95, y: p.y - d[1] * p.l * 0.95, z: z(), v: L().lift * 5, e: 1.5 }; }; bout('oiseau', perche); }
        if (p.bout === 'marteau') { const queue = (g) => { const d = dir(g); return { x: p.x - d[0] * p.l * 0.7, y: p.y - d[1] * p.l * 0.7, z: z(), v: 0 }; }; bout('marteau', () => queue(L().g));
          ajoute(id + 't', { pas: 3, r: 50, dessin: (M, fin) => { mat(M, 'bronze', 'tour'); F.timbre(M, { p: [0, 0], r: 30 }, fin); } }, (m) => { const q = queue(p.a); R(m, q.x, q.y - 16, z() - 4); }, p); } }
      else if (p.t === 'oiseau' || p.t === 'papillon') bout(p.t, () => ({ x: p.x, y: p.y - 12, z: z(), v: 0.5 * Math.sin(2 * ang(p)) }));
      else if (p.t === 'danseuse' || p.t === 'lanterne') ajoute(id, D[p.t](p), (m) => Ry(m, p.x, p.y + 24, z() + 52, ang(p)), p);
      else if (p.t === 'musique') { ajoute(id, D.musique(), (m) => { const a = ang(p), c = Math.cos(a), s = Math.sin(a); m.set([1, 0, 0, p.x, 0, c, -s, p.y, 0, s, c, z() + 30]); }, p); ajoute(id + 'q', D.peigne(), (m) => R(m, p.x, p.y, z() + 48), p); }
      else if (p.t === 'moulin' || p.t === 'coucou') { ajoute(id, p.t === 'moulin' ? D.tour() : D.maison(), (m) => R(m, p.x, p.y, z()), p); if (p.t === 'moulin') tourne(D.helice(), 6, 'v'); else { ajoute(id + 'o', D.oiseau(), (m) => { const u = Math.max(0, Math.sin(ang(p))); const e = 0.25 + 0.55 * u; m.set([e, 0, 0, p.x + 4 * u, 0, e, 0, p.y - 6, 0, 0, e, z() - 22 + 56 * u]); }, p); } } }
    for (const l of et.p) if (l.t === 'courroie') { const a = piece(et, l.a), b = piece(et, l.b); if (!a || !b) continue; const z = zc(Math.max(a.c, b.c)) + 14;
      for (const [q, r, k] of [[a, l.ra, 'a'], [b, l.rb, 'b']]) ajoute('p' + l.i + k, { pas: 3, r: r + 4, dessin: (M, fin) => { mat(M, 'acier', 'tour'); F.revolution(M, [[0, 8, 0], [r + 3, 8, 1], [r + 3, 6, 0], [r - 2, 3, -1], [r - 2, -3, -1], [r + 3, -6, 0], [r + 3, -8, 1], [0, -8, 0]], fin ? 40 : 18); mat(M, 'laiton', 'rond'); for (let i = 0; i < 3; i++) { const d = dir(T * i / 3); vis(M, d[0] * r * 0.55, d[1] * r * 0.55, 8, 4, fin); } } }, (m) => R(m, q.x, q.y, z, ang(q)), l);
      ajoute('p' + l.i, { pas: 3, r: 700, dessin: (M, fin) => { mat(M, 'laiton-vieux', 'mat'); const d = Math.hypot(b.x - a.x, b.y - a.y), g = Math.atan2(b.y - a.y, b.x - a.x), h = Math.acos(borne((l.cr ? l.ra + l.rb : l.ra - l.rb) / d, -1, 1)), L = [];
        const arc = (cx, cy, r, u, v) => { for (let i = 0; i <= 14; i++) { const w = u + (v - u) * i / 14; L.push([cx + Math.cos(w) * r, cy + Math.sin(w) * r, 0]); } };
        arc(a.x, a.y, l.ra, g + h, g + T - h); if (l.cr) arc(b.x, b.y, l.rb, g + PI + h, g + PI - h); else arc(b.x, b.y, l.rb, g - h, g + h); F.tube(M, L, 3.2, 8, true); } }, (m) => R(m, 0, 0, z), l); }
    for (const l of et.p) if (l.t === 'bielle') { const a = piece(et, l.a), b = piece(et, l.b); if (!a || !b) continue; const z = () => zc(Math.max(a.c, b.c)) + 20;
      if (b.t === 'roue') { let dernier = [a.x, a.y, b.x, b.y, (a.x + b.x) / 2, a.y + l.l]; const ou = () => { const w = V.sim.double(l.i); if (w) dernier = [...w[0], ...w[1], ...w[2]]; return dernier; };
        for (const k of [0, 1]) ajoute('p' + l.i + k, { pas: 3, r: l.l + 12, dessin: (M, fin) => { mat(M, 'acier', 'trait'); F.pont(M, { points: [{ p: [0, 0], r: 11 }, { p: [0, l.l], r: 9 }], ep: 5, taille: 0.5, fini: N.trait }, fin); vis(M, 0, 0, 2.5, 6, fin); if (k) { mat(M, 'acier-bleui', 'poli'); F.vers(M, F.place(0, l.l, 4), () => F.revolution(M, [[0, 12, 0], [5, 9, 1], [9, 4, 0], [9, 0, 0]], 20)); } } }, (m) => { const q = ou(), x = q[k * 2], y = q[k * 2 + 1]; R(m, x, y, z() + k * 6, vers(q[4] - x, q[5] - y)); }, l);
        continue; }
      const bouts = () => V.bielle(l);
      ajoute('p' + l.i, { pas: 3, r: l.l + 80, dessin: (M, fin) => { if (l.plume) { mat(M, 'laiton', 'trait'); plaque(M, [[[0, l.l / 2 - 6], [0, l.l / 2 + 6], [-70, l.l / 2 + 2], [-70, l.l / 2 - 2]].reverse()], 3, 6, 0.8, fin); mat(M, 'acier-bleui', 'poli'); plaque(M, [rond(-70, l.l / 2, 7, 16)], 0, 9, 1.5, fin); } mat(M, 'acier', 'trait'); F.pont(M, { points: [{ p: [0, 0], r: 12 }, { p: [0, l.l], r: 12 }], ep: 6, taille: 0.5, fini: N.trait }, fin); vis(M, 0, 0, 3, 7, fin); vis(M, 0, l.l, 3, 7, fin); } }, (m) => { const [x, y, X, Y] = bouts(); R(m, x, y, z(), vers(X - x, Y - y)); }, l); }
    if (V.tenu && V.tenu.pose) V.tenu.pose();
    V.items = it;
    const meca = { nom: 'etabli', arbres: [], cadrans: [], bati: [], pieces: it.map((o) => ({ id: o.id, type: 'etabli', p: [0, 0], z: 0, ep: 20, r: o.des.r, module: o.des.pas, dessin: o.des.dessin })) };
    RO.metal.poser(meca, { angle: () => 0 });
    const L = RO.metal.scene.liste; for (let i = 0; i < L.length; i++) { const o = it[i], e = L[i]; o.e = e; e.matrice = o.m; e.pas = o.des.pas; o.demi = Math.max(20, (e.z1 - e.z0) / 2); }
    placer(); };
  const placer = () => { for (const o of V.items) { o.f(o.m); const e = o.e, m = o.m; e.cx = m[3]; e.cy = m[7]; e.z = 0; e.z0 = m[11] - o.demi; e.z1 = m[11] + o.demi; } };
  V.refaire = () => { V.sim.resoudre(); poserScene(); };

  /* ---- annuler, changer ---- */
  const garder = () => { V.annul.push(JSON.stringify(V.et)); if (V.annul.length > 40) V.annul.shift(); };
  V.charger = (et, sansAnnul) => { if (!sansAnnul && V.sim) garder(); V.et = copie(et); zone = mode.cadre ? mode.cadre(V.et) : null; if (cam) cadrer(); V.sel = null; V.tenu = null; liens = null; V.traces = {}; V.sim = C.creer(V.et); poserScene(); barreSel(); tiroirMaj(); };
  V.change = () => { V.refaire(); barreSel(); tiroirMaj(); if (mode.change) mode.change(V); };
  V.annuler = () => { const s = V.annul.pop(); if (!s) return; V.et = JSON.parse(s); V.sel = null; V.sim = C.creer(V.et); poserScene(); barreSel(); tiroirMaj(); if (mode.change) mode.change(V); };
  V.jeter = (p) => { garder(); const morts = new Set([p.i]); for (const q of V.et.p) if ((q.t === 'bielle' || q.t === 'courroie') && (q.a === p.i || q.b === p.i)) morts.add(q.i); if (mode.rendu) for (const q of V.et.p) if (morts.has(q.i)) mode.rendu(V, q); V.et.p = V.et.p.filter((q) => !morts.has(q.i)); V.sel = null; son('retombee', 0.4); V.change(); };

  /* ---- la barre de la pièce choisie ---- */
  const NOMS = { roue: 'roue', ech: 'roue d’échappement', came: 'came', levier: 'levier', manivelle: 'manivelle', ressort: 'ressort', poids: 'poids', balancier: 'balancier', cliquet: 'cliquet', courroie: 'courroie', bielle: 'bielle' };
  V.NOMS = NOMS;
  const barreSel = () => { if (!barre) return; barre.textContent = ''; const p = V.sel && piece(V.et, V.sel.i); barre.style.display = p ? '' : 'none'; if (!p) return;
    const agir = (f, s) => () => { garder(); f(); son(s || 'clic', 0.5); V.change(); };
    const mot2 = (t) => el('span', barre, { textContent: t });
    const actes = mode.permis;
    const rivee = !!(mode.fixe && mode.fixe(p)), peut = (k) => !actes || (actes.includes(k) && !(rivee && (k === 'dents' || k === 'sens' || k === 'couche')));
    if (p.t === 'roue' && peut('dents')) { bouton(barre, '−', agir(() => { p.n = Math.max(8, p.n - (p.n > 24 ? 4 : 2)); }), 'moins de dents'); const s = mot2(p.n + ' dents'); s.style.touchAction = 'none'; s.style.cursor = 'ew-resize'; let x0 = null, n0 = 0;
      s.addEventListener('pointerdown', (e) => { x0 = e.clientX; n0 = p.n; s.setPointerCapture(e.pointerId); garder(); }); s.addEventListener('pointermove', (e) => { if (x0 === null) return; const n = borne(n0 + Math.round((e.clientX - x0) / 6), 8, 96); if (n !== p.n) { p.n = n; s.textContent = n + ' dents'; son('clic', 0.3); } }); s.addEventListener('pointerup', () => { if (x0 === null) return; x0 = null; V.change(); });
      bouton(barre, '+', agir(() => { p.n = Math.min(96, p.n + (p.n >= 24 ? 4 : 2)); }), 'plus de dents'); }
    else mot2(NOMS[p.t] || p.t);
    if (p.t === 'manivelle' && !rivee) { bouton(barre, p.arret ? 'Tourner' : 'Arrêter', agir(() => { p.arret = !p.arret; })); bouton(barre, 'Inverser', agir(() => { p.s = -p.s; })); }
    if (p.t === 'ressort' || p.t === 'poids') { bouton(barre, 'Remonter', agir(() => { p.ch = Math.max(p.ch0 || 0, 14); }, 'ressort')); if (peut('sens')) bouton(barre, 'Inverser', agir(() => { p.s = -p.s; })); }
    if (p.t === 'balancier') { mot2((p.L / 10).toFixed(1).replace('.', ',') + ' cm'); bouton(barre, 'Plus court', agir(() => { p.L = Math.max(120, p.L - (p.L > 260 ? 20 : 10)); if (Math.abs(p.L - 248) < 6) p.L = 248; })); bouton(barre, 'Plus long', agir(() => { p.L = Math.min(440, p.L + (p.L >= 248 ? 20 : 10)); if (Math.abs(p.L - 248) < 6) p.L = 248; })); }
    if (p.t === 'came') { bouton(barre, '↺ Caler', agir(() => { p.ph = (p.ph || 0) + PI / 12; })); bouton(barre, '↻', agir(() => { p.ph = (p.ph || 0) - PI / 12; }), 'caler dans l’autre sens'); if (peut('dessin')) bouton(barre, 'Dessiner', () => dessiner(p)); }
    if (p.t === 'cliquet') bouton(barre, 'Retourner', agir(() => { p.s = -p.s; }, 'declic'));
    if (p.t === 'courroie') { bouton(barre, p.cr ? 'Décroiser' : 'Croiser', agir(() => { p.cr = p.cr ? 0 : 1; })); bouton(barre, 'Poulies', agir(() => { const L = [[32, 32], [48, 24], [24, 48]], k = L.findIndex((q) => q[0] === p.ra); [p.ra, p.rb] = L[(k + 1) % 3]; })); }
    if (p.t === 'bielle') { bouton(barre, 'Plus courte', agir(() => { p.l = Math.max(60, p.l - 20); })); bouton(barre, 'Plus longue', agir(() => { p.l = Math.min(420, p.l + 20); })); bouton(barre, 'Maneton −', agir(() => { p.rp = Math.max(20, p.rp - 10); })); bouton(barre, 'Maneton +', agir(() => { p.rp = Math.min(80, p.rp + 10); })); if (!actes) bouton(barre, p.plume ? 'Sans plume' : 'Plume', agir(() => { p.plume = p.plume ? 0 : 1; V.traces = {}; })); }
    if (p.t === 'levier' && peut('bout')) bouton(barre, 'Bout', agir(() => { const L = ['marteau', 'oiseau', 'papillon', 'rien']; p.bout = L[(L.indexOf(p.bout) + 1) % L.length]; }));
    if (p.t !== 'bielle' && p.t !== 'courroie' && p.t !== 'balancier' && peut('couche')) { bouton(barre, '▲', agir(() => { p.c = Math.min(6, p.c + 1); }), 'monter d’un étage'); bouton(barre, '▼', agir(() => { p.c = Math.max(0, p.c - 1); }), 'descendre d’un étage'); }
    if (!mode.tiroir) bouton(barre, 'Doubler', () => { garder(); const q = copie(p); q.i = ++V.et.q; V.et.p.push(q); if (q.t !== 'courroie' && q.t !== 'bielle') C.poser(V.et, q, p.x + 70, p.y - 90); V.sel = { i: q.i }; son('clic', 0.5); V.change(); });
    if (!rivee) bouton(barre, mode.tiroir ? 'Ranger' : 'Jeter', () => V.jeter(p));
  };
  /* ---- la manette (../manette) : la pièce choisie, par petits pas (tout ce qui tient au même arbre suit) ; une suite de pas = un seul « Annuler » ---- */
  let gM = null, finM = 0;
  const choisie = () => (V.sim && V.sel && piece(V.et, V.sel.i)) || null;
  const porte = (p) => p && p.t !== 'bielle' && p.t !== 'courroie';
  const permis = (p, k) => !mode.permis || (mode.permis.includes(k) && !(mode.fixe && mode.fixe(p) && (k === 'dents' || k === 'couche')));
  const angle = (p) => (p.t === 'came' ? 'ph' : p.t === 'levier' ? 'a' : null);
  function finGeste() {
    if (!gM) return; const q = gM; gM = null; clearTimeout(finM); const p = choisie();
    if (p && q.bouge && porte(p)) { /* posée : l'engrènement s'accroche s'il est tout près */
      const pile = V.et.p.filter((o) => porte(o) && o.t !== 'balancier' && cle(o) === cle(p)); if (!pile.includes(p)) pile.push(p);
      const a = C.aimant({ p: V.et.p.filter((o) => o === p || !pile.includes(o)), q: V.et.q, traces: V.et.traces }, p, p.x, p.y, 7);
      /* l'aimant n'attire jamais en arrière : un petit pas voulu reste fait */
      if (a.clic && Math.hypot(a.x - q.x0, a.y - q.y0) >= Math.hypot(p.x - q.x0, p.y - q.y0)) { for (const o of pile) { o.x = a.x; o.y = a.y; } V.flash = { x: a.x, y: a.y, z: zc(p.c), t: 1 }; son('declic', 0.6); }
    }
    V.change();
  }
  const commencer = () => { if (!gM) { garder(); gM = {}; } clearTimeout(finM); finM = setTimeout(finGeste, 700); };
  V.manette = {
    choisie() { const p = choisie(); if (!porte(p)) return null; const o = { id: 'p' + p.i, x: p.x, y: p.y, z: zc(p.c), sol: 0, l: 2 * C.rayon(p), p: 2 * C.rayon(p) }, k = angle(p); if (k) o.rz = -(p[k] || 0) * 180 / PI; return o; },
    projeter: (x, y, z) => { const s = V.ecran(x, y, z); return [s[0], s[1]]; },
    bouger(v) {
      const p = choisie(); if (!porte(p) || gestes.size) return false;
      if (v.taille) {
        if (p.t === 'roue' && permis(p, 'dents')) { commencer(); const s = v.taille > 0 ? 1 : -1; p.n = Math.max(8, Math.min(96, p.n + s * (p.n + s > 24 ? 4 : 2))); }
        else if (p.t === 'balancier') { commencer(); p.L = Math.max(120, p.L + (v.taille > 0 ? 20 : -20)); }
        else return false;
        V.refaire(); return true;
      }
      if (v.drz) { const k = angle(p); if (!k) return false; commencer(); p[k] = (p[k] || 0) - v.drz * PI / 180; V.refaire(); return true; }
      if (!v.dx && !v.dy) return false;
      if (mode.fixe && mode.fixe(p)) { V.dire('Cette pièce est rivée.', 2); return false; }
      const pile = V.et.p.filter((o) => porte(o) && o.t !== 'balancier' && cle(o) === cle(p)); if (!pile.includes(p)) pile.push(p);
      commencer(); if (!gM.bouge) { gM.bouge = true; gM.x0 = p.x; gM.y0 = p.y; }
      const x = Math.max(-492, Math.min(492, p.x + (v.dx || 0))) - p.x, y = Math.max(-276, Math.min(276, p.y + (v.dy || 0))) - p.y;
      for (const o of pile) { o.x += x; o.y += y; } V.refaire(); return true;
    },
    valider() { finGeste(); V.sel = null; barreSel(); },
    annuler() { finGeste(); const s = V.sel; V.annuler(); if (s && piece(V.et, s.i)) { V.sel = s; barreSel(); } },
    copier() { finGeste(); const b = [...barre.querySelectorAll('button')].find((e) => e.textContent === 'Doubler'); if (b) b.click(); },
    jeter() { finGeste(); const p = choisie(); if (p && !(mode.fixe && mode.fixe(p))) V.jeter(p); },
    voisine(sens) {
      finGeste(); const l = V.et.p.filter(porte).sort((a, b) => V.ecran(a.x, a.y, 0)[0] - V.ecran(b.x, b.y, 0)[0]); if (!l.length) return;
      const i = l.findIndex((o) => V.sel && o.i === V.sel.i); V.sel = { i: l[(i + sens + l.length) % l.length].i }; barreSel();
    },
    voisins: () => { const p = choisie(); return p ? V.et.p.filter((o) => porte(o) && cle(o) !== cle(p)).map((o) => ({ x: o.x, y: o.y, z: 0, l: 2 * C.rayon(o), p: 2 * C.rayon(o) })) : []; },
    cadrer: () => { zone = mode.cadre ? mode.cadre(V.et) : null; cadrer(); },
  };
  /* dessiner une came au doigt : un tour autour du centre */
  const dessiner = (p) => { const fond = el('div', ui, { className: 'et-dessin' }), c = el('canvas', fond), L = Math.min(RO.lp, RO.hp) - 90; c.width = c.height = L * 2; c.style.width = c.style.height = L + 'px'; const x = c.getContext('2d'), k = L / 160; let r = p.r.slice(), bas = false;
    const voir = () => { x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, L, L); x.strokeStyle = '#8a744066'; for (const q of [20, 70]) { x.beginPath(); x.arc(L / 2, L / 2, q * k, 0, T); x.stroke(); } x.beginPath(); for (let i = 0; i <= 36; i++) { const d = dir(T * (i % 36) / 36), q = r[i % 36] * k; x[i ? 'lineTo' : 'moveTo'](L / 2 + d[0] * q, L / 2 - d[1] * q); } x.fillStyle = '#c9a55c'; x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(L / 2, L / 2, 6 * k, 0, T); x.fill(); };
    let avant = null; const trace = (e) => { const b = c.getBoundingClientRect(), dx = (e.clientX - b.left - L / 2) / k, dy = (L / 2 - (e.clientY - b.top)) / k, i = Math.round(mod(vers(dx, dy), T) / T * 36) % 36, q = borne(Math.round(Math.hypot(dx, dy)), 20, 70); if (avant !== null) { let n = mod(i - avant + 18, 36) - 18; for (let j = 1; j < Math.abs(n); j++) r[mod(avant + j * Math.sign(n), 36)] = Math.round(r[avant] + (q - r[avant]) * j / Math.abs(n)); } r[i] = q; avant = i; voir(); };
    c.addEventListener('pointerdown', (e) => { bas = true; avant = null; c.setPointerCapture(e.pointerId); trace(e); }); c.addEventListener('pointermove', (e) => { if (bas) trace(e); }); c.addEventListener('pointerup', () => { bas = false; });
    const b = el('div', fond); bouton(b, 'Tailler', () => { garder(); p.r = r; fond.remove(); son('accroche', 0.6); V.change(); }); bouton(b, 'Laisser', () => fond.remove()); voir(); };

  /* ---- le tiroir ---- */
  const reste = (q) => (q.qte === undefined ? 99 : q.qte - V.et.p.filter((p) => p.res === q.cle).length);
  const tiroirMaj = () => { if (!tiroir) return; tiroir.textContent = ''; const liste = mode.tiroir ? mode.tiroir() : E.TIROIR; tiroir.style.display = liste.length ? '' : 'none';
    for (const q of liste) { const n = reste(q); if (n <= 0) continue; const b = el('button', tiroir, { type: 'button' }); b.setAttribute('aria-label', NOMS[q.t] || q.t); b.innerHTML = (E.ICONES[q.icone || (q.t === 'roue' && q.n <= 14 ? 'pignon' : q.t)] || '') + (q.t === 'roue' ? '<i>' + q.n + '</i>' : q.qte > 1 ? '<i>×' + n + '</i>' : '');
      let x0 = 0, y0 = 0, pris = null;
      let s0 = 0, defile = false;
      b.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; pris = e.pointerId; s0 = tiroir.scrollLeft; defile = false; if (e.pointerType === 'mouse') b.setPointerCapture(e.pointerId); /* à la souris, sinon le geste se perd en sortant du bouton */ });
      b.addEventListener('pointermove', (e) => { if (pris !== e.pointerId) return; if (!gestes.has(e.pointerId)) { const gx = e.clientX - x0, gy = y0 - e.clientY;
          /* le geste est à nous seuls (le navigateur ne défile pas) : vers le haut ou en biais, on porte la pièce ; à plat, on fait défiler le tiroir */
          if (gy < 14 || gy < Math.abs(gx) * (defile ? 1.5 : 0.45)) { if (Math.abs(gx) > 10) { defile = true; tiroir.scrollLeft = s0 - gx; } return; } if (b.hasPointerCapture && !b.hasPointerCapture(e.pointerId)) b.setPointerCapture(e.pointerId); if (!sortir(q, e.pointerId, e.clientX, e.clientY)) return; } V.doigt('glisse', e.clientX, e.clientY, e.pointerId); });
      b.addEventListener('pointerup', (e) => { if (pris !== e.pointerId) return; pris = null; if (gestes.has(e.pointerId)) V.doigt('leve', e.clientX, e.clientY, e.pointerId); else if (Math.hypot(e.clientX - x0, e.clientY - y0) < 12) toucher(q); });
      b.addEventListener('pointercancel', (e) => { pris = null; if (gestes.has(e.pointerId)) V.doigt('leve', e.clientX, e.clientY, e.pointerId); }); } };
  const creerDe = (q) => { const o = copie(q); delete o.t; delete o.qte; delete o.cle; delete o.icone; if (q.cle !== undefined) o.res = q.cle; return C.neuve(V.et, q.t, o); };
  const sortir = (q, id, sx, sy) => { if (q.t === 'bielle' || q.t === 'courroie') { toucher(q); return false; } garder(); const p = creerDe(q); const w = V.monde(sx, sy - 56, zc(1)); p.x = w[0]; p.y = w[1]; p.c = 1; V.sel = { i: p.i }; V.sim.resoudre(); V.tenu = { p }; gestes.set(id, { genre: 'porte', p, pile: [p], sx, sy, bouge: true, dx: 0, dy: 0 }); poserScene(); barreSel(); return true; };
  const toucher = (q) => { if (q.t === 'bielle' || q.t === 'courroie') { liens = { q, a: null }; V.dire(q.t === 'bielle' ? 'Toucher une roue, puis un levier ou une autre roue.' : 'Toucher deux arbres.', 6); return; }
    garder(); const traces = q.t === 'roue' && V.et.traces && (mode.tiroir ? mode.tiroir() : E.TIROIR).every((o) => o.t === 'roue');
    /* une seule place marquée : la roue essayée juste avant retourne au tiroir, on peut toutes les essayer */
    if (traces) V.et.p = V.et.p.filter((o) => !(o.res !== undefined && V.et.traces.some((t) => Math.hypot(o.x - t.x, o.y - t.y) < 3)));
    const p = creerDe(q), a = C.accrocher(V.et, p, zone, traces);
    if (a) { p.x = a.x; p.y = a.y; p.c = a.c; V.flash = { x: a.x, y: a.y, z: zc(a.c), t: 1 }; }
    else { let x = 0, y = 0; for (let k = 0; k < 40; k++) { const g = k * 2.4, d = 30 * Math.sqrt(k); x = Math.cos(g) * d * 2; y = Math.sin(g) * d; if (!V.et.p.some((o) => o !== p && o.t !== 'bielle' && o.t !== 'courroie' && Math.hypot(o.x - x, o.y - y) < C.rayon(o) + C.rayon(p) + 6)) break; } p.x = 9999; p.y = 9999; C.poser(V.et, p, x, y, 1); }
    V.sel = { i: p.i }; V.traces = {}; son(a ? 'declic' : 'clic', a ? 0.7 : 0.5); V.change(); };

  /* ---- les doigts sur la platine ---- */
  V.sous = (sx, sy) => { let best = null, note = -1e9; for (const p of V.et.p) { if (p.t === 'courroie' || p.t === 'bielle' || p.fixeCache) continue; const s = V.ecran(p.x, p.y, zc(p.c)); let d = Math.hypot(sx - s[0], sy - s[1]); const R = Math.max(22, C.rayon(p) * s[2]);
      if (p.t === 'levier') { const g = V.sim.levier(p.i).g, u = dir(g), t = V.ecran(p.x + u[0] * p.l, p.y + u[1] * p.l, zc(p.c)), vx = t[0] - s[0], vy = t[1] - s[1], k = borne(((sx - s[0]) * vx + (sy - s[1]) * vy) / (vx * vx + vy * vy), 0, 1); d = Math.hypot(sx - s[0] - vx * k, sy - s[1] - vy * k); if (d > 24) continue; const n = 1000 + p.c - d / 100; if (n > note) { note = n; best = p; } continue; }
      if (p.t === 'balancier') { const t = V.ecran(p.x, p.y - p.L * 0.66, 0); d = Math.min(d, Math.hypot(sx - t[0], sy - t[1])); }
      if (d > R) continue; const n = (d < 22 ? 100 : 0) + p.c * 2 - d / R; if (n > note) { note = n; best = p; } }
    if (!best) for (const l of V.et.p) { if (l.t !== 'courroie' && l.t !== 'bielle') continue; const a = piece(V.et, l.a), b = piece(V.et, l.b); if (!a || !b) continue; const s = V.ecran(a.x, a.y, 40), t = V.ecran(b.x, b.y, 40), vx = t[0] - s[0], vy = t[1] - s[1], k = borne(((sx - s[0]) * vx + (sy - s[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1); if (Math.hypot(sx - s[0] - vx * k, sy - s[1] - vy * k) < 34) best = l; }
    return best; };
  /* la vue : plus près (k < 1) ou plus loin, et déplacée de (dx, dy) sur la platine */
  const voir = (k, dx, dy) => { const z = zone || [-492, -276, 492, 276], l0 = z[2] - z[0], h0 = z[3] - z[1], l = borne(l0 * k, 340, 1100), h = h0 * l / l0;
    /* le montage ne sort jamais de l'écran : le milieu de la vue reste parmi les pièces */
    const L = V.et.p.filter((p) => p.t !== 'bielle' && p.t !== 'courroie'), X = L.length ? L.map((p) => p.x) : [0], Y = L.length ? L.map((p) => p.y) : [0];
    const tenir = (v, P, large) => { const a = Math.min(...P), b = Math.max(...P), m = (a + b) / 2, j = Math.max((b - a) * 0.2, (b - a) / 2 - large / 4); return borne(v, m - j, m + j); };
    const cx = tenir((z[0] + z[2]) / 2 + dx, X, l), cy = tenir((z[1] + z[3]) / 2 + dy, Y, h); zone = [cx - l / 2, cy - h / 2, cx + l / 2, cy + h / 2]; cadrer(); };
  V.voir = voir;
  const molette = (e) => { if (e.target !== RO.toile) return; e.preventDefault(); voir(Math.exp(e.deltaY * 0.0012), 0, 0); };
  V.doigt = (type, sx, sy, id) => {
    if (!V.sim) return; V.calme = 0;
    if (type === 'pose') { let p = V.sous(sx, sy);
      if (liens && p && liens.q.t === 'bielle' && p.t !== 'levier' && p.t !== 'roue') p = V.et.p.find((q) => q.t === 'roue' && cle(q) === cle(p)) || p; /* sous la manivelle, c’est la roue qu’on vise */
      if (liens && p) { const q = liens.q; if (!liens.a) { liens.a = p; V.dire('Et maintenant le second.', 6); son('clic', 0.4); return; } const a = liens.a; if (q.t === 'bielle' ? (p.t === 'levier' && a.t !== 'levier') || (p.t === 'roue' && a.t === 'roue' && cle(p) !== cle(a)) : p !== a && cle(p) !== cle(a) && p.t !== 'levier' && a.t !== 'levier') { garder(); const l = creerDe(q); l.a = a.i; l.b = p.i; if (q.t === 'bielle' && q.l === undefined) { l.l = Math.round(Math.hypot(a.x - p.x, a.y - p.y) / 10) * 10; if (p.t === 'roue') l.l = Math.max(120, l.l + 30); } liens = null; V.sel = { i: l.i }; son('declic', 0.6); V.change(); } else { liens = null; V.dire('Cela ne s’attache pas ainsi.', 3); } return; }
      if (!p) { gestes.set(id, { genre: 'vide', sx, sy, x: sx, y: sy }); return; }
      const s = V.ecran(p.x, p.y, zc(p.c)), d = Math.hypot(sx - s[0], sy - s[1]);
      if ((p.t === 'manivelle' || p.t === 'ressort') && d > Math.max(16, 22 * s[2])) gestes.set(id, { genre: 'tour', p, sx, sy, g: Math.atan2(s[1] - sy, sx - s[0]), s, bouge: false, cumul: 0 });
      else { const l = p.t === 'bielle' || p.t === 'courroie'; const pile = l ? [p] : (d < Math.max(14, 16 * s[2]) ? V.et.p.filter((q) => q.t !== 'bielle' && q.t !== 'courroie' && q.t !== 'balancier' && cle(q) === cle(p)) : [p]); if (!pile.includes(p)) pile.push(p); gestes.set(id, { genre: 'porte', p, pile, sx, sy, bouge: false, dx: p.x || 0, dy: p.y || 0, fixe: l || (mode.fixe && mode.fixe(p)) }); }
      return; }
    const G = gestes.get(id); if (!G) return;
    if (G.genre === 'vide') { if (type === 'glisse') { if (!G.loin && Math.hypot(sx - G.sx, sy - G.sy) < 10) return; G.loin = true; const autre = [...gestes.values()].find((q) => q !== G && q.genre === 'vide');
        if (autre) { const avant = Math.hypot(G.x - autre.x, G.y - autre.y), apres = Math.hypot(sx - autre.x, sy - autre.y); if (avant > 20 && apres > 20) voir(avant / apres, 0, 0); autre.loin = true; }
        else { const a = V.monde(G.x, G.y, 0), c = V.monde(sx, sy, 0); voir(1, a[0] - c[0], a[1] - c[1]); }
        G.x = sx; G.y = sy; }
      else if (type === 'leve') { gestes.delete(id); if (!G.loin) { V.sel = null; liens = null; barreSel(); } } return; }
    const p = G.p;
    if (G.genre === 'tour') { if (type === 'glisse') { const g = Math.atan2(G.s[1] - sy, sx - G.s[0]), d = ecart(g - G.g); G.g = g; if (!G.bouge && Math.hypot(sx - G.sx, sy - G.sy) < 8) return; if (!G.bouge) { G.bouge = true; garder(); } G.cumul += d;
          if (p.t === 'ressort') { if (d * -p.s > 0) { p.ch = Math.min(30, p.ch + Math.abs(d) / T * 3); if (Math.abs(G.cumul) > 0.5) { G.cumul = 0; son('ressort', 0.6); } } const c = V.sim.compDe(p.i); if (c) c.w = 0; }
          else { const c = V.sim.compDe(p.i), a = V.sim.arbres.find((a) => a.ps.includes(p)); if (c && a && !c.bloque && !c.raison) { c.th += d / a.r; c.main = true; p.tenue = true; p.arret0 = p.arret0 === undefined ? !!p.arret : p.arret0; p.arret = true; c.w = 0; if (Math.abs(G.cumul) > 0.3) { G.cumul = 0; son('clic', 0.3); } } else if (Math.abs(G.cumul) > 0.3) { G.cumul = 0; son('accroche', 0.5); } } }
        if (type === 'leve') { gestes.delete(id); if (p.tenue) { p.arret = p.arret0; delete p.arret0; delete p.tenue; } V.sel = { i: p.i }; barreSel(); if (G.bouge && mode.change) mode.change(V); } return; }
    if (type === 'glisse') { if (!G.bouge) { if (G.fixe || Math.hypot(sx - G.sx, sy - G.sy) < 9) return; G.bouge = true; garder(); V.tenu = { p }; }
      const w = V.monde(sx, sy - 56, zc(p.c)), dx = w[0] - p.x, dy = w[1] - p.y; for (const q of G.pile) { q.x += dx; q.y += dy; } G.sx2 = sx; G.sy2 = sy;
      const a = C.aimant(V.et, p, p.x, p.y, 14); G.aimant = a.clic ? a : null; return; }
    if (type === 'leve') { gestes.delete(id); V.tenu = null;
      if (!G.bouge) { V.sel = { i: p.i }; son('clic', 0.3); barreSel(); if (G.fixe && mode.fixe && mode.fixe(p)) V.dire('Cette pièce est rivée.', 2); return; }
      if (sy > RO.hp - 52 - (parseFloat(document.documentElement.style.getPropertyValue('--mn-bas')) || 0) && p.t !== 'bielle' && !(mode.fixe && mode.fixe(p))) { const ids = new Set(G.pile.map((q) => q.i)); for (const q of V.et.p) if ((q.t === 'bielle' || q.t === 'courroie') && (ids.has(q.a) || ids.has(q.b))) ids.add(q.i); if (mode.rendu) for (const q of V.et.p) if (ids.has(q.i)) mode.rendu(V, q); V.et.p = V.et.p.filter((q) => !ids.has(q.i)); V.sel = null; son('retombee', 0.4); V.change(); return; }
      const bas = Math.min(...G.pile.map((q) => q.c)), x = p.x, y = p.y, hauts = G.pile.map((q) => q.c - bas); for (const q of G.pile) q.fixeCache = true;
      const autres = { p: V.et.p.filter((q) => !q.fixeCache || q === p), q: V.et.q, traces: V.et.traces }, a = C.aimant(autres, p, x, y, 16); for (let i = 0; i < G.pile.length; i++) { const q = G.pile[i]; delete q.fixeCache; q.x = a.x; q.y = a.y; q.c = Math.min(6, a.c + (G.pile.length > 1 ? hauts[i] : 0)); if (a.a !== undefined) q.a = a.a; }
      if (a.clic) { son(a.pile ? 'declic' : 'clic', 0.7); V.flash = { x: a.x, y: a.y, z: zc(a.c), t: 1 }; }
      V.sel = { i: p.i }; V.traces = {}; V.change(); }
  };

  /* ---- image, temps ---- */
  const noter = (i, x, y) => { const t = (V.traces[i] = V.traces[i] || []), q = t[t.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - y) > 2) { t.push([x, y]); if (t.length > 3200) t.shift(); } };
  /* les deux bouts d'une bielle, et la pointe que porte son petit bras */
  V.bielle = (l) => { const a = piece(V.et, l.a), b = piece(V.et, l.b), L = a && b && V.sim.levier(b.i); if (!L) return null; const u = dir(V.sim.angle(a.i)), v = dir(L.g); return [a.x + u[0] * l.rp, a.y + u[1] * l.rp, b.x + v[0] * b.l * 0.6, b.y + v[1] * b.l * 0.6]; };
  V.plume = (l) => { const w = V.sim.double(l.i); if (w) return w[2]; const q = V.bielle(l); if (!q) return null; const d = dir(vers(q[2] - q[0], q[3] - q[1])), n = [d[1], -d[0]]; return [q[0] + d[0] * l.l / 2 + n[0] * 70, q[1] + d[1] * l.l / 2 + n[1] * 70]; };
  V.pas = (dt) => { if (!V.sim) return; V.sim.pas(dt); V.lueur += dt; V.calme = (V.calme || 0) + dt; if (V.flash) { V.flash.t -= dt * 2.5; if (V.flash.t <= 0) V.flash = null; }
    const ev = V.sim.evts; let n = 0;
    while (ev.length && n < 6) { const e = ev.shift(); n++; if (e.g === 'tic' || e.g === 'tac') son(e.g, 0.4); else if (e.g === 'coince') son('accroche', 0.7, 0.7); else if (e.g === 'coup') { if (e.bout === 'marteau') son('timbre', 0.6, 1); else if (e.bout === 'oiseau') son('petale', 0.4); else son('clic', 0.3); } else if (e.g === 'note') { const p = piece(V.et, e.i); son('timbre', 0.45, p && p.t === 'musique' ? [1, 1.12, 1.25, 1.5, 1.33, 1.25, 1.68, 1.5][e.k] : 0.75); } }
    ev.length = 0;
    V.tGrince = (V.tGrince || 0) + dt; if (V.tGrince > 0.9 && V.sim.comps.some((c) => (c.bloque || c.cale || c.raison) && c.sources.length)) { V.tGrince = 0; son('accroche', 0.25, 0.6); }
    /* les tracés du pinceau */
    for (const p of V.et.p) if (p.t === 'pinceau') { const d = dir(V.sim.angle(p.i)); noter(p.i, p.x + d[0] * 88, p.y + d[1] * 88); }
    for (const l of V.et.p) if (l.t === 'bielle' && (l.plume || piece(V.et, l.b).t === 'roue')) { const q = V.plume(l); if (q) noter(l.i, q[0], q[1]); }
  };
  const voile = () => { const c = dessus, d = RO.dpr || 1; if (c.width !== Math.round(RO.lp * d) || c.height !== Math.round(RO.hp * d)) { c.width = Math.round(RO.lp * d); c.height = Math.round(RO.hp * d); } cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, RO.lp, RO.hp);
    const lueur = (x, y, z, r, coul) => { const s = V.ecran(x, y, z), R = r * s[2]; if (!(R > 0)) return; const g = cx.createRadialGradient(s[0], s[1], R * 0.2, s[0], s[1], R); g.addColorStop(0, coul[0]); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(s[0], s[1], R, 0, T); cx.fill(); };
    const cercle = (x, y, z, r, coul, l) => { cx.strokeStyle = coul; cx.lineWidth = l; cx.beginPath(); for (let i = 0; i <= 40; i++) { const s = V.ecran(x + Math.cos(T * i / 40) * r, y + Math.sin(T * i / 40) * r, z); cx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); } cx.stroke(); };
    const rouge = 'rgba(255,60,16,' + (0.46 + 0.14 * Math.sin(V.lueur * 7)).toFixed(2) + ')';
    for (const i of V.sim.coupables()) { const p = piece(V.et, i); if (p && p.x !== undefined && p.t !== 'bielle' && p.t !== 'courroie') lueur(p.x, p.y, zc(p.c) + 8, C.rayon(p) * 1.25, [rouge]); }
    for (const k in V.traces || {}) { const t = V.traces[k]; cx.strokeStyle = 'rgba(120,190,255,0.75)'; cx.lineWidth = 1.6; cx.beginPath(); for (let i = 0; i < t.length; i++) { const s = V.ecran(t[i][0], t[i][1], 4); cx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); } cx.stroke(); }
    for (const p of V.et.p) { if (p.t === 'ressort' || p.t === 'poids') { const k = borne(p.ch / 14, 0, 1); if (p.t === 'ressort') { const s = V.ecran(p.x, p.y, zc(p.c) + 18); cx.strokeStyle = '#8a744088'; cx.lineWidth = 3; cx.beginPath(); cx.arc(s[0], s[1], 68 * s[2], 0, T); cx.stroke(); cx.strokeStyle = k < 0.08 ? '#ff5030' : '#ffd27a'; cx.beginPath(); cx.arc(s[0], s[1], 68 * s[2], -PI / 2, -PI / 2 + T * Math.max(0.01, k)); cx.stroke(); } }
      if (p.t === 'lanterne' && V.fete > 0) lueur(p.x, p.y + 24, zc(p.c) + 60, 150, ['rgba(255,190,80,0.55)']); }
    if (V.fete > 0) for (const p of V.et.p) if (p.cible) lueur(p.x, p.y, zc(p.c) + 20, 130, ['rgba(255,200,110,' + (0.16 + 0.08 * Math.sin(V.lueur * 4)).toFixed(2) + ')']);
    let cibleTrace = null; for (const q of V.et.traces || []) { if (V.et.p.some((p) => p.t !== 'bielle' && p.t !== 'courroie' && Math.hypot(p.x - q.x, p.y - q.y) < 3)) continue; const k = 0.5 + 0.5 * Math.sin(V.lueur * 3.2), o = V.ecran(q.x, q.y, zc(q.c || 0)); cibleTrace = o;
      lueur(q.x, q.y, zc(q.c || 0), q.r * 1.5, ['rgba(255,190,90,' + (0.2 + 0.2 * k).toFixed(2) + ')']);
      cx.strokeStyle = 'rgba(255,220,140,' + (0.55 + 0.4 * k).toFixed(2) + ')'; cx.lineWidth = 2.4; cx.setLineDash([9, 6]); cx.lineDashOffset = -V.lueur * 14; cx.beginPath(); const L = q.r >= 40 ? dents(q.x, q.y, q.r - 2, Math.round(q.r / 2)) : Array.from({ length: 32 }, (_, i) => [q.x + Math.cos(T * i / 32) * q.r, q.y + Math.sin(T * i / 32) * q.r]); L.forEach((a, i) => { const s = V.ecran(a[0], a[1], zc(q.c || 0)); cx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); }); cx.closePath(); cx.stroke(); cx.setLineDash([]); }
    const b0 = cibleTrace && V.calme > 3 && !gestes.size && tiroir && mode.tiroir && mode.tiroir().every((q) => q.t === 'roue') && tiroir.firstChild; /* le doigt fantôme : seulement quand une roue est bien ce qu'il faut */
    if (b0) { const r = b0.getBoundingClientRect(), u = ((V.calme - 3) % 2.6) / 2.6, k = RO.lisse(0.12, 0.7, u), x = r.x + r.width / 2 + (cibleTrace[0] - r.x - r.width / 2) * k, y = r.y + 4 + (cibleTrace[1] - r.y - 4) * k, a = RO.lisse(0, 0.12, u) * (1 - RO.lisse(0.86, 1, u));
      const g = cx.createRadialGradient(x, y, 2, x, y, 22); g.addColorStop(0, 'rgba(255,245,215,' + (0.95 * a).toFixed(2) + ')'); g.addColorStop(0.55, 'rgba(255,215,130,' + (0.6 * a).toFixed(2) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 22, 0, T); cx.fill();
      if (u > 0.7) { cx.strokeStyle = 'rgba(255,235,180,' + ((1 - u) / 0.3).toFixed(2) + ')'; cx.lineWidth = 3; cx.beginPath(); cx.arc(cibleTrace[0], cibleTrace[1], 16 + (u - 0.7) * 160, 0, T); cx.stroke(); } }
    const s = V.sel && piece(V.et, V.sel.i); if (s && s.t !== 'bielle' && s.t !== 'courroie') cercle(s.x, s.y, zc(s.c), C.rayon(s) + 9, 'rgba(255,222,150,0.8)', 1.5);
    for (const G of gestes.values()) if (G.genre === 'porte' && G.bouge && G.aimant) { const a = G.aimant; cercle(a.x, a.y, zc(a.c), C.rayon(G.p) + 2, 'rgba(150,230,255,0.85)', 2); }
    if (V.flash) cercle(V.flash.x, V.flash.y, V.flash.z, 20 + 60 * (1 - V.flash.t), 'rgba(255,240,200,' + V.flash.t.toFixed(2) + ')', 3);
  };
  V.rendre = (o) => { if (!V.sim) return; if (vueL !== RO.lp || vueH !== RO.hp) cadrer(); placer(); RO.metal.rendre(cam, Object.assign({ eclat: 0.8, flou: 0 }, o)); voile(); };

  V.entrer = () => {
    if (!style) style = el('style', document.head, { textContent: '.et button{font:13px Georgia,serif;color:#f0dcae;background:rgba(20,16,10,.82);border:1px solid #6d5a33;border-radius:9px;min-width:44px;height:44px;padding:0 9px;cursor:pointer;flex:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none}.et button.ici{background:#6d5a33;color:#fff}.et canvas.voile{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;mix-blend-mode:screen}.et-haut,.et-sel{position:fixed;display:flex;gap:4px;align-items:center;z-index:4}.et-haut{left:6px;top:3px;max-width:calc(100vw - 170px);overflow-x:auto;scrollbar-width:none}.et-sel{left:50%;transform:translateX(-50%);bottom:54px;max-width:92vw;overflow-x:auto;scrollbar-width:none}.et-sel span,.et-haut span{font:13px Georgia,serif;color:#f0dcae;padding:0 7px;white-space:nowrap;line-height:44px;text-shadow:0 1px 3px #000}.et-haut span{background:rgba(20,16,10,.82);border-radius:9px;min-width:44px;text-align:center;flex:none}.et-tiroir{position:fixed;left:0;right:0;bottom:0;height:50px;display:flex;gap:3px;padding:2px 4px;overflow-x:auto;scrollbar-width:none;background:linear-gradient(rgba(10,8,5,.55),rgba(30,22,12,.95));border-top:1px solid #6d5a33;z-index:3;justify-content:safe center}.et .et-tiroir button{width:46px;min-width:44px;height:46px;padding:2px;position:relative;touch-action:none}.et-tiroir svg{width:36px;height:36px;pointer-events:none}.et-tiroir i{position:absolute;right:3px;bottom:0;font:italic 10px Georgia;color:#ffe9b8;pointer-events:none}.et-mot{position:fixed;left:50%;top:50px;transform:translateX(-50%);margin:0;font:15px Georgia,serif;color:#ffeabb;text-shadow:0 1px 3px #000;background:rgba(14,11,7,.78);padding:3px 12px;border-radius:9px;transition:opacity .4s;opacity:0;pointer-events:none;white-space:nowrap;z-index:5}.et-dessin{position:fixed;inset:0;background:rgba(0,0,0,.86);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;z-index:9}.et-dessin canvas{touch-action:none}.et-dessin div{display:flex;gap:8px}' });
    ui = el('div', document.body, { className: 'et' }); dessus = el('canvas', ui, { className: 'voile' }); cx = dessus.getContext('2d'); haut = el('div', ui, { className: 'et-haut' }); mot = el('p', ui, { className: 'et-mot' }); barre = el('div', ui, { className: 'et-sel' }); tiroir = el('div', ui, { className: 'et-tiroir' });
    if (mode.haut) mode.haut(haut, V); gestes.clear(); vueL = 0; V.annul = []; V.calme = 0; cadrer(); V.charger(mode.depart(), true); window.addEventListener('wheel', molette, { passive: false }); };
  V.sortir = () => { window.removeEventListener('wheel', molette); if (ui) ui.remove(); ui = haut = barre = tiroir = dessus = mot = null; gestes.clear(); liens = null; V.mode.quitter && V.mode.quitter(V); V.sim = null; V.items = []; V.traces = {}; };
  V.gestes = gestes;
  return V;
};

/* ---- L'établi : le bac à sable ---- */
E.TIROIR = [{ t: 'roue', n: 24 }, { t: 'roue', n: 12 }, { t: 'roue', n: 48 }, { t: 'roue', n: 80 }, { t: 'manivelle' }, { t: 'ressort' }, { t: 'poids' }, { t: 'ech' }, { t: 'balancier' }, { t: 'came' }, { t: 'levier' }, { t: 'bielle' }, { t: 'courroie' }, { t: 'cliquet' }, { t: 'volant' }, { t: 'ailettes' }, { t: 'aiguille' }, { t: 'cloche' }, { t: 'oiseau' }, { t: 'danseuse' }, { t: 'helice' }, { t: 'pinceau' }];
const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
let memoire = null;
/* la place réellement prise par un montage : objets, bouts des leviers, chaîne du poids, dessin des deux bielles */
E.boite = (et) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const voir = (x, y, w, h, b) => { x0 = Math.min(x0, x - w); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y - (b === undefined ? h : b)); y1 = Math.max(y1, y + h); };
  const J = { coucou: [80, 118, 150], moulin: [96, 96, 116], papillon: [84, 84, 108], musique: [100, 82, 84], lanterne: [82, 112, 46], danseuse: [78, 146, 58] };
  let dessine = false;
  for (const p of et.p) { if (p.t === 'bielle') { const q = piece(et, p.b); if (q && q.t === 'roue') dessine = true; continue; } if (p.t === 'courroie') continue;
    if (p.t === 'levier') { const u = dir(p.a), au = (k) => [p.x + u[0] * p.l * k, p.y + u[1] * p.l * k]; voir(p.x, p.y, 22, 22);
      if (p.bout === 'papillon') voir(...au(1), 80, 96, 40); else voir(...au(1), 20, 20); if (p.bout === 'oiseau') voir(...au(-0.95), 86, 100, 10); if (p.bout === 'marteau') voir(...au(-0.7), 36, 30, 48); continue; }
    const R = C.rayon(p), [w, h, b] = p.temoin ? [62, 62, 62] : p.t === 'aiguille' ? (p.cible ? [56, 92, 70] : [90, 90, 90]) : J[p.t] || (p.t === 'balancier' ? [34, 20, p.L * 0.66 + 46] : p.t === 'poids' ? [50, 45, 200] : p.t === 'helice' ? [76, 76, 76] : p.t === 'cloche' ? [60, 125, 30] : p.t === 'pinceau' ? [90, 90, 90] : [R, R, R]); voir(p.x, p.y, w, h, b); }
  if (dessine) { const s = C.creer(copie(et)), B = et.p.filter((p) => p.t === 'bielle'); for (let i = 0; i < 1500; i++) { s.pas(1 / 60); if (i % 6 === 0) for (const l of B) { const w = s.double(l.i); if (w) voir(w[2][0], w[2][1], 12, 12); } } }
  return [x0, y0, x1, y1]; };
const autour = (et) => { if (!et.p.length) return [-290, -170, 290, 170]; /* table vide : on s'approche, la première pièce se voit */ const [x0, y0, x1, y1] = E.boite(et), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, l = borne(x1 - x0 + 24, 440, 984), h = borne(y1 - y0 + 16, 250, 552); return [cx - l / 2, cy - h / 2, cx + l / 2, cy + h / 2]; };
const bac = E.atelier({ cadre: autour, depart: () => memoire || C.EXEMPLES[0].f(), quitter: (V) => { memoire = V.et; },
  haut: (h, V) => { const menu = (ouvrir) => { h.textContent = ''; if (!ouvrir) { V.bouton(h, 'Annuler', () => V.annuler()); V.bouton(h, 'Exemples', () => menu('ex')); V.bouton(h, 'Garder', () => menu('g')); V.bouton(h, 'Tout vider', () => { V.charger({ p: [], q: 0 }); V.dire('Table rase. « Annuler » la rend.'); }); return; }
        V.bouton(h, '✕', () => menu(), 'fermer');
        if (ouvrir === 'ex') for (const x of C.EXEMPLES) V.bouton(h, x.nom, () => { V.charger(x.f()); menu(); V.dire(x.nom); });
        else for (const k of [1, 2, 3]) { const plein = lire('ro-etabli-' + k); V.bouton(h, 'Ranger ' + k, () => { V.dire(ecrire('ro-etabli-' + k, V.et) ? 'Gardé en ' + k + '.' : 'Impossible de garder ici.'); menu(); }); if (plein) V.bouton(h, 'Reprendre ' + k, () => { V.charger(plein); menu(); }); } };
    menu(); } });
E.bac = bac;
RO.objets = RO.objets || [];
RO.objets.push({ id: 'etabli', nom: 'L’établi', entrer: () => bac.entrer(), sortir: () => bac.sortir(), pas: (dt) => bac.pas(dt), rendre: () => bac.rendre(), doigt: (t, x, y, id) => bac.doigt(t, x, y, id) });
})();

/* La Compagnie du Grenier · les pièces qui portent des rails : boucle, hélice, tremplin, vrille, ascenseur. Sans DOM ni three.
   Repère local : on entre en (0,0,0) vers +x, y en haut, z à droite. Une pièce rend une liste de points avec leur normale (le haut du rail).
   M.faire({ op:'voie+', voie:{ genre:'boucle', sur:{ voie, s } } })      la pose DANS une voie, raccords compris
   M.faire({ op:'voie+', voie:{ genre:'helice', sur:{ voie, bout:1 }, haut:40 } })   au bout d'une voie
   M.faire({ op:'voie+', voie:{ genre:'tremplin', support, x, z, ry } })   libre : elle s'aimante aux bouts tout proches */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, V = GR.voies = GR.voies || {}, P = V.pieces = V.pieces || {}, PI = Math.PI;
const doux = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), S = (u, a) => a * (u - Math.sin(2 * PI * u) / (2 * PI)); // déport sans à-coup

P.boucle = { nom: 'Boucle', elan: 125, reglages: { taille: 1.25 }, pts(o) {
  const k = o.taille || 1.25, w = 6.6, L = 19, X = [], b = 1 / (19 * k), h = 1 / (10.5 * k); let phi = 0, x = L, y = 0; const ds = 1; const C = [];
  while (phi < 2 * PI) { C.push([x, y, phi]); const q = b + (h - b) * (1 - Math.cos(phi)) / 2, m = phi + q * ds / 2; x += Math.cos(m) * ds; y += Math.sin(m) * ds; phi += q * ds; } C.push([x, y, 2 * PI]);
  const y1 = y, dx = 0; for (let i = 0; i <= 8; i++) X.push([L * i / 8 * .999, 0, -S(i / 8, w / 2), 0, 1, 0]); X.pop();
  const n = C.length - 1; for (let i = 0; i <= n; i += 2) { const c = C[i], u = i / n; X.push([c[0] + dx, c[1] - y1 * u, -w / 2 + S(u, w), -Math.sin(c[2]), Math.cos(c[2]), 0]); if (i === n - 1) { i = n - 2; } }
  const xf = C[n][0]; for (let i = 1; i <= 8; i++) X.push([xf + L * i / 8, 0, w / 2 - S(i / 8, w / 2), 0, 1, 0]); return X; } };

P.vrille = { nom: 'Vrille', elan: 95, reglages: { longueur: 66, tours: 1 }, pts(o) {
  const L = o.longueur || 66, n = Math.round(L / 2.2), r = 5, T = o.tours || 1, X = [[0, 0, 0, 0, 1, 0], [3, 0, 0, 0, 1, 0]]; for (let i = 0; i <= n; i++) { const u = i / n, a = 2 * PI * T * (u - .8 * Math.sin(2 * PI * u) / (2 * PI)); X.push([6 + L * u, r - r * Math.cos(a), r * Math.sin(a), 0, Math.cos(a), -Math.sin(a)]); } X.push([L + 9, 0, 0, 0, 1, 0], [L + 12, 0, 0, 0, 1, 0]); return X; } };

P.helice = { nom: 'Hélice', reglages: { haut: 8.6, rayon: 18, sens: 1 }, pts(o) { // haut < 0 : descend ; sens 1 : tourne à droite
  const H = o.haut || 8.6, R = Math.max(16, o.rayon || 18), q = Math.max(3, Math.round(Math.abs(H) / 8.6 * 4)), A = q * PI / 2, L = A * R, s = o.sens === -1 ? -1 : 1, n = Math.round(L / 3.2), X = [], d = Math.min(.18, 14 / L); const pro = u => { const v = 1 / (1 - d); return u < d ? v * u * u / (2 * d) : u > 1 - d ? 1 - v * (1 - u) * (1 - u) / (2 * d) : v * (u - d / 2); };
  for (let i = 0; i <= n; i++) { const u = i / n, a = A * u; X.push([R * Math.sin(a), H * pro(u), s * R * (1 - Math.cos(a)), 0, 1, 0]); } return X; }, sansN: true };

P.tremplin = { nom: 'Tremplin', elan: 140, reglages: { atterrissage: true }, pts(o) {
  const a = .49, R = 21, v = 140, g = GR.G, X = []; let x = 0, y = 0; const pose = (dx, dy, t) => { x += dx; y += dy; X.push([x, y, 0, -Math.sin(t), Math.cos(t), 0]); }; X.push([0, 0, 0, 0, 1, 0]); pose(3, 0, 0); pose(3, 0, 0);
  const nA = 5; for (let i = 1; i <= nA; i++) { const t0 = a * (i - 1) / nA, t = a * i / nA; pose(R * (Math.sin(t) - Math.sin(t0)), R * (Math.cos(t0) - Math.cos(t)), t); } for (let i = 0; i < 3; i++) pose(2 * Math.cos(a), 2 * Math.sin(a), a); X.lip = X.length - 1; if (o.atterrissage === false) return X;
  const vx = v * Math.cos(a), vy = v * Math.sin(a), T = 2 * vy / g, n = 12, x0 = x, y0 = y; for (let i = 1; i <= n; i++) { const t = T * i / n, w = Math.atan2(vy - g * t, vx); x = x0 + vx * t; y = y0 + vy * t - g * t * t / 2; X.push([x, y, 0, -Math.sin(w), Math.cos(w), 0]); } X.sol = X.length - 1;
  for (let i = 0; i < 3; i++) pose(2 * Math.cos(a), -2 * Math.sin(a), -a); for (let i = 1; i <= nA; i++) { const t0 = a * (1 - (i - 1) / nA), t = a * (1 - i / nA); pose(R * (Math.sin(t0) - Math.sin(t)), -R * (Math.cos(t) - Math.cos(t0)), -t); } pose(3, 0, 0); pose(3, 0, 0); return X; } };

P.ascenseur = { nom: 'Ascenseur', reglages: { haut: 40, longueur: 42 }, pts(o) { const L = o.longueur || 42, X = []; for (let i = 0; i <= 12; i++) X.push([L * i / 12, 0, 0, 0, 1, 0]); return X; }, sansN: true };

/* fabrique une pièce au monde : même forme qu'un résultat de tracer */
function fabriquer(genre, o, x, y, z, ry) {
  const D = P[genre], L = D.pts(o), c = Math.cos(ry), s = Math.sin(ry), rot = (a, b) => [a * c + b * s, -a * s + b * c], pts = [], n = [];
  for (const p of L) { const q = rot(p[0], p[2]), m = rot(p[3], p[5]); pts.push([x + q[0], y + p[1], z + q[1]]); n.push([m[0], p[4], m[1]]); }
  const uni = (a, b) => { const l = Math.sqrt(a.reduce((q, v, i) => q + (b[i] - v) ** 2, 0)) || 1; return a.map((v, i) => (b[i] - v) / l); }, N = pts.length; let td = uni(pts[0], pts[1]), tf = uni(pts[N - 2], pts[N - 1]);
  if (genre === 'helice') { const H = o.haut || 8.6, q = Math.max(3, Math.round(Math.abs(H) / 8.6 * 4)), A = q * PI / 2, e = o.sens === -1 ? -1 : 1, a = rot(1, 0), b = rot(Math.cos(A), e * Math.sin(A)); td = [a[0], 0, a[1]]; tf = [b[0], 0, b[1]]; }
  const r = { ok: true, genre, pts, td, tf, style: o.style || null, reglages: {}, accroches: { debut: null, fin: null }, croisements: [], raison: '' }; for (const k in D.reglages) r.reglages[k] = o[k] !== undefined ? o[k] : D.reglages[k]; if (!D.sansN) r.n = n; if (D.elan) r.elan = D.elan;
  if (genre === 'ascenseur') { r.leve = o.haut || 40; r.sansAccroche = false; } if (L.lip && L.sol) { const t = V.table(r), a = {}, sA = t.proche(...pts[L.lip], a).s, sB = t.proche(...pts[L.sol], a).s; r.saut = { de: sA, a: sB, v: 140 }; }
  const t = V.table(r); r.s = t.longueur; let k = 0, pm = 0; for (let i = 0; i < t.m; i++) { k = Math.max(k, Math.abs(t.T[i * V.NC + 9])); pm = Math.max(pm, Math.abs(t.T[i * V.NC + 4])); } r.rayonMin = 1 / Math.max(k, 1e-6); r.penteMax = pm; return r; }
V.fabriquer = fabriquer;
const ryDe = (tx, tz) => Math.atan2(-tz, tx);
/* place libre au-dessus : rien d'autre pour l'instant que les bornes de la pièce */
function dehors(M, t) { const S = M.supports.sol; for (const p of t.pts) if (S && !GR.dansSupport(S, p[0], p[2], 3)) return true; return !!V.obstacle(V.table(t)); }

V.piece = function (M, genre, o) { // aperçu ou pose : { ok, pts, … } ; avec « sur.s », la pose se fait par t.executer
  if (!P[genre]) return { ok: false, id: null, raison: 'Pièce inconnue : ' + genre }; const non = r => ({ ok: false, id: null, pts: [], raison: r });
  if (o.sur && o.sur.voie) { const id = o.sur.voie; if (!M.voies[id]) return non('Cette voie n’est plus là.');
    if (o.sur.bout !== undefined) { const b = V.bout(M, id, o.sur.bout), t = fabriquer(genre, o, b.x, b.y, b.z, ryDe(b.tx, b.tz)); t.support = M.voies[id].support; if (dehors(M, t)) return non(V.phrases.place); t.accroches.debut = { genre: 'bout', voie: id, bout: o.sur.bout, x: b.x, y: b.y, z: b.z }; t.morceaux = V.morceaux(M, t); return t; }
    const c = V.courbe(M, id), v = M.voies[id]; if (v.genre !== 'libre') return non('Il y a déjà une pièce ici.'); let s = o.sur.s; const essai = fabriquer(genre, o, 0, 0, 0, 0), der = essai.pts[essai.pts.length - 1], a = der[0] / 2; if (Math.abs(der[2]) > .01 || genre === 'ascenseur' || genre === 'tremplin' && o.atterrissage === false) return non('Celle-ci se pose au bout d’une voie.');
    const K = [0, 8, 14, 22, 32, 44, 60, 80], mini = a + 6, n = M.noeuds[v.debut], boucle = v.debut && v.debut === v.fin && n && n.voies.length === 2; if (c.longueur < 2 * mini + (boucle ? 20 : 0)) return non('Il faut un bout de voie de ' + Math.ceil(mini / 5) * 10 + ' cm.');
    const e = {}, f = {}, L = c.longueur, mod = u => boucle ? ((u % L) + L) % L : u, lo = boucle ? s - 45 : Math.max(mini, s - 45), hi = boucle ? s + 45 : Math.min(L - mini, s + 45); let ms = boucle ? s : Math.min(Math.max(s, mini), L - mini), mc = 1e9; // le coin le plus droit, tout près du doigt
    for (let u = lo; u <= hi; u += 3) { c.en(mod(u), e); let k = 0; for (const w of [-1, -.6, .6, 1]) { c.en(mod(u + w * (a + 4)), f); k += 1 - (e.tx * f.tx + e.tz * f.tz) + Math.abs((f.x - e.x) * e.tz - (f.z - e.z) * e.tx) * .05; } const q = k * 40 + Math.abs(u - s) * .05; if (q < mc) { mc = q; ms = u; } } s = mod(ms);
    const t = poseSur(M, genre, o, c, s, a, 0, mod); if (dehors(M, t)) return non(V.phrases.place); t.support = v.support; t.morceaux = [{ genre: 'sol', de: 0, a: t.s }];
    t.executer = (M, op) => { for (const k of K) for (const f of k ? [.5, 0, .85] : [0]) { const r = M.faire({ op: 'voie+', piece: { ok: true, inserer: { id, s, a, k, f, genre, o, boucle } }, style: op.style }); if (r.ok) return r.id; } throw new Error('Il faut un bout plus droit pour cette pièce.'); };
    return t; }
  const S = M.supports[o.support || 'table'] || Object.values(M.supports)[0], y = o.y !== undefined ? o.y : GR.hauteurSol(M, S.id, o.x, o.z) + V.POSE; let t = fabriquer(genre, o, o.x, y, o.z, o.ry || 0);
  const L = V.boutsLibres(M), N = t.pts.length; const port = (t, b) => { const p = t.pts[b ? N - 1 : 0], d = b ? t.tf : t.td.map(v => -v); return { x: p[0], y: p[1] + (b && t.leve || 0), z: p[2], tx: d[0], tz: d[2] }; };
  for (const b of [0, 1]) for (const l of L) { const q = V.bout(M, l.voie, l.bout), p = port(t, b), d = Math.sqrt((p.x - q.x) ** 2 + (p.z - q.z) ** 2); if (d < 8 && Math.abs(p.y - q.y) < 6 && p.tx * q.tx + p.tz * q.tz < -.8) { const acc = { genre: 'bout', voie: l.voie, bout: l.bout, x: q.x, y: q.y, z: q.z }; if (!t.accroches.debut && !t.accroches.fin) { const dr = ryDe(-q.tx, -q.tz) - ryDe(p.tx, p.tz), t0 = fabriquer(genre, o, 0, 0, 0, (o.ry || 0) + dr), p0 = port(t0, b); t = fabriquer(genre, o, q.x - p0.x, q.y - p0.y, q.z - p0.z, (o.ry || 0) + dr); t.accroches[b ? 'fin' : 'debut'] = acc; } else if (d < .3 && Math.abs(p.y - q.y) < .3) t.accroches[b ? 'fin' : 'debut'] = acc; } }
  t.support = S.id; if (dehors(M, t)) return non(V.phrases.place); t.morceaux = V.morceaux(M, t); return t; };

/* la pièce posée sur la corde du tronçon qu'elle remplace */
function poseSur(M, genre, o, c, s, a, k, mod, fl) { const e = c.en(mod(s - a - k), {}), f = c.en(mod(s + a + k), {}), dx = f.x - e.x, dz = f.z - e.z, h = Math.sqrt(dx * dx + dz * dz) || 1, g = c.en(mod(s), {}), w = fl || 0, mx = (e.x + f.x) / 2 * (1 - w) + g.x * w, mz = (e.z + f.z) / 2 * (1 - w) + g.z * w; return fabriquer(genre, o, mx - dx / h * a, (e.y + f.y) / 2, mz - dz / h * a, ryDe(dx, dz)); }
/* petit raccord entre deux bouts qui se font face : quintique, courbure nulle aux deux extrémités */
function raccord(e, f, d) { let mieux = null; for (const g of [.8, 1, 1.25]) { const T = d * g, P = []; const n = Math.max(3, Math.round(d / 3)); for (let i = 0; i <= n; i++) { const u = i / n, u3 = u * u * u, u4 = u3 * u, u5 = u4 * u, h = 10 * u3 - 15 * u4 + 6 * u5, a = u - 6 * u3 + 8 * u4 - 3 * u5, b = -4 * u3 + 7 * u4 - 3 * u5; P.push(['x', 'y', 'z'].map(c => e[c] + (f[c] - e[c]) * h + T * (e['t' + c] * a - f['t' + c] * b))); }
  const r = { ok: true, genre: 'libre', pts: P, td: [e.tx, e.ty, e.tz], tf: [-f.tx, -f.ty, -f.tz], croisements: [], raison: '' }, t = V.table(r); let k = 0, p = 0; for (let i = 0; i < t.m; i++) { k = Math.max(k, Math.abs(t.T[i * V.NC + 9])); p = Math.max(p, Math.abs(t.T[i * V.NC + 4])); } r.rayonMin = 1 / Math.max(k, 1e-6); r.penteMax = p; r.s = t.longueur; if (p < .13 && r.rayonMin > 13.8 && (!mieux || r.rayonMin > mieux.rayonMin)) mieux = r; } return mieux; }
/* déplace la couture d'une boucle fermée */
function recoudre(M, id, s) { const v = M.voies[id], base = {}; for (const q of ['genre', 'support', 'style', 'vitesseMax']) base[q] = v[q]; const w = V.couper(M, id, s), A = M.voies[w.a], B = M.voies[w.b], N = Object.assign(base, { id: M.neuf('voie'), pts: B.pts.concat(A.pts.slice(1)).map(p => p.slice()), td: B.td, tf: A.tf, ferme: true, debut: null, fin: null }); V._.retirer(M, w.a); V._.retirer(M, w.b); N.morceaux = V.morceaux(M, N); V._.faire(M, { op: 'voie+', voie: N }); const n = V._.joindre(M, [{ id: N.id, bout: 1 }, { id: N.id, bout: 0 }], N.pts[0].slice()); V._.attacher(M, N.id, 0, n); V._.attacher(M, N.id, 1, n); return N.id; }

/* insertion dans une voie : on coupe de part et d'autre, on pose, on raccorde */
const deplier0 = V.deplier;
V.deplier = function (M, op) { const t = op.piece; if (!t || !t.inserer) return deplier0(M, op);
  try { let { id, s, a, k, f: fl, genre, o, boucle } = t.inserer, c = V.courbe(M, id); if (boucle && (s - a - k < 8 || s + a + k > c.longueur - 8)) { const m = c.longueur / 2, L = c.longueur; id = recoudre(M, id, m); s = s >= m ? s - m : s + L - m; c = V.courbe(M, id); }
    const g = s - a - k, d = s + a + k; if (g < 5 || d > c.longueur - 5) return { ok: false, id: null, raison: 'Pas la place ici.' };
    const p = poseSur(M, genre, o, c, s, a, k, u => u, fl); if (dehors(M, p)) throw new Error(V.phrases.place); p.support = M.voies[id].support; const u = V.couper(M, id, g), w = V.couper(M, u.b, d - g); V._.retirer(M, w.a); p.morceaux = V.morceaux(M, p); const pid = V._.poser(M, p, { style: op.style });
    const joindre = (A, bA, B, bB) => { const e = V.bout(M, A, bA), f = V.bout(M, B, bB), dist = Math.sqrt((e.x - f.x) ** 2 + (e.y - f.y) ** 2 + (e.z - f.z) ** 2); if (dist < .12 && e.tx * f.tx + e.tz * f.tz < -.9994) { const n = V._.joindre(M, [{ id: A, bout: bA }, { id: B, bout: bB }], [e.x, e.y, e.z]); V._.attacher(M, A, bA, n); V._.attacher(M, B, bB, n); return; }
      if (k < 7) throw new Error('pas aligné'); const r = raccord(e, f, dist); if (!r) throw new Error('Il faut un bout plus droit pour cette pièce.'); r.support = p.support; r.accroches = { debut: { genre: 'bout', voie: A, bout: bA, x: e.x, y: e.y, z: e.z }, fin: { genre: 'bout', voie: B, bout: bB, x: f.x, y: f.y, z: f.z } }; r.morceaux = V.morceaux(M, r); V._.poser(M, r, { style: op.style }); };
    joindre(u.a, 1, pid, 0); joindre(pid, 1, w.b, 0); return { ops: [], id: pid };
  } catch (e) { if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError) throw e; return { ok: false, id: null, raison: e.message }; } };
V.chauffer = function () { const M = GR.monde(), T = []; for (let i = 0; i < 40; i++) T.push({ x: 40 * Math.cos(i / 6), y: 76, z: 30 * Math.sin(i / 6), support: 'table' }); for (let k = 0; k < 3; k++) V.tracer(M, T); }; // à appeler au calme, une fois : le premier trait n'attendra pas
})(globalThis);

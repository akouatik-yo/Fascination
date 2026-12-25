/* Paillasse & Compagnie · pc-commandes.js : prendre une pièce de machine au doigt et la tourner. (Première version, écrite avec le microscope ; G la reprend.)
 *  M = une machine posée : { app, m (matrice 3×4 du monde), prises, commandes, decale(id) → hauteur en cm }
 *  PC.commandes.viser(px, py) → { M, id, cmd, prise } | null         la prise la plus proche sous le doigt (44 points au moins)
 *  PC.commandes.prendre(px, py) → prise tenue | null · .tourner(px, py) · .lacher() → { bref }     · PC.commandes.machines = [M…]
 *  Le doigt tient un POINT de la pièce : la pièce tourne pour que ce point le suive, quelle que soit la vue (de face on tourne en rond, de profil on fait rouler).
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, L = []; let tenu = null;
const app = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]], dir = (m, d) => [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]];
const proj = (p) => PC.V.projeter(p[0], p[1], p[2]), dec = (M, id, p) => { const h = M.decale ? M.decale(id) : 0; return h ? [p[0], p[1] + h, p[2]] : p; };
const tourne = (p, c, a, t) => { const x = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], C = Math.cos(t), S = Math.sin(t), d = x[0] * a[0] + x[1] * a[1] + x[2] * a[2], v = [a[1] * x[2] - a[2] * x[1], a[2] * x[0] - a[0] * x[2], a[0] * x[1] - a[1] * x[0]]; return [0, 1, 2].map((i) => c[i] + x[i] * C + v[i] * S + a[i] * d * (1 - C)); };
const C = PC.commandes = { machines: L, get tenu() { return tenu; },
  viser(px, py) { let mieux = null, note = 1; for (const M of L) for (const id in M.prises) { const P = M.prises[id], w = app(M.m, dec(M, id, P.c)), s = proj(w); if (!s) continue; const o = PC.V.camera.oeil, dd = Math.hypot(w[0] - o.x, w[1] - o.y, w[2] - o.z), e = proj([w[0], w[1] + 1, w[2]]), cm = e ? Math.hypot(e.x - s.x, e.y - s.y) : 8, r = Math.max(23, P.r * cm), d = Math.hypot(px - s.x, py - s.y) / r + dd * .0008; if (d < note) { note = d; mieux = { M, id, cmd: M.commandes[id], prise: P, r, x: s.x, y: s.y }; } } return mieux; },
  prendre(px, py) { const v = C.viser(px, py); if (!v) return null; const P = v.prise, M = v.M; tenu = Object.assign(v, { x0: px, y0: py, px, py, chemin: 0, t0: performance.now() });
    if (P.axe) { const a = dir(M.m, P.axe), c = app(M.m, dec(M, v.id, P.pivot || P.c)); tenu.axe = a; tenu.centre = c;
      /* le point tenu : sur la face vue de la pièce, sous le doigt ; un levier se tient par sa boule */
      if (P.pivot) tenu.p = app(M.m, dec(M, v.id, P.c)); else { const ry = PC.V.rayon(px, py), o = [ry.o.x, ry.o.y, ry.o.z], d = [ry.d.x, ry.d.y, ry.d.z], k = d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; let p; if (Math.abs(k) > .35) { const t = ((c[0] - o[0]) * a[0] + (c[1] - o[1]) * a[1] + (c[2] - o[2]) * a[2]) / k; p = o.map((q, i) => q + d[i] * t); } else { /* vue par la tranche : le point du bord le plus proche de l'œil */ const f = [o[0] - c[0], o[1] - c[1], o[2] - c[2]], g = f[0] * a[0] + f[1] * a[1] + f[2] * a[2], h = f.map((q, i) => q - a[i] * g), l = Math.hypot(...h) || 1; p = c.map((q, i) => q + h[i] / l * P.r * .9); tenu.roule = true; } const u = p.map((q, i) => q - c[i]), l = Math.hypot(...u); if (l < P.r * .35) { const z = l < .05 ? [0, 1, 0] : u.map((q) => q / l); p = c.map((q, i) => q + z[i] * P.r * .6); } tenu.p = p; } }
    PC.bus.dire('pris', { id: v.id, app: M.app }); return tenu; },
  tourner(px, py) { const t = tenu; if (!t) return; const dx = px - t.px, dy = py - t.py; t.px = px; t.py = py; t.chemin = Math.max(t.chemin, Math.hypot(px - t.x0, py - t.y0)); if (!t.axe || t.chemin < 7 && t.prise.tap) return; const e = .02, a = proj(t.p), q = proj(tourne(t.p, t.centre, t.axe, e)); if (!a || !q) return; const jx = (q.x - a.x) / e, jy = (q.y - a.y) / e, j2 = Math.max(jx * jx + jy * jy, 260); const d = PC.borne((dx * jx + dy * jy) / j2, -.6, .6); if (!d) return;
    if (!t.roule) t.p = tourne(t.p, t.centre, t.axe, d); t.angle = (t.angle || 0) + d; t.M.agir(t.id, d); },
  lacher() { const t = tenu; tenu = null; if (!t) return null; const bref = t.chemin < 9 && performance.now() - t.t0 < 450; if (t.M.fin) t.M.fin(t.id, bref); PC.bus.dire('pose', { id: t.id, app: t.M.app }); return { id: t.id, bref }; } };
})(typeof window !== 'undefined' ? window : globalThis);

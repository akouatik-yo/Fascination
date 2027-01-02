/* La Compagnie du Grenier · gr-forme.js : le bâtisseur de solides (couleurs par sommet) et le registre des modèles. Sans three ni DOM : marche dans Node.
 *
 *  const f = GR.forme();
 *  Options communes : x y z (position), rx ry rz (radians, ordre Y X Z), couleur, brille 0..1 (reflet franc), lueur 0..1 (fenêtre, ampoule : s'allume le soir ; 1 = toujours vive),
 *                     souple 0..1 (ondule un peu : feuillage, drapeau), trait:false (pas de contour), menu:true (petit détail : disparaît de loin, et sans contour de loin).
 *  Couleurs : '#rrggbb', ou '$1' '$2' '$3' (teintes de l'exemplaire), avec un ton : '$1*0.8' (plus sombre) '$1*1.2' (plus clair).
 *  f.boite(l,h,p,o)          POSÉE sur y, centrée en x et z (o.centre:true → centrée aussi en y) ; o.biseau (cm) ; o.l2, o.p2 : dessus plus petit ou plus grand (tronc de pyramide) ; o.dx : dessus décalé
 *  f.cylindre(r1,r2,h,o)     r1 dessous, r2 dessus ; o.cotes ; o.axe 'y' (posé sur y) | 'x' | 'z' (centré sur x,y,z : chaudière, roue) ; o.arc:[a0,a1] (demi-lune, voûte)
 *  f.sphere(r,o)             centrée ; o.cotes, o.etages, o.ex ey ez (étirement), o.demi:true (coupole) ; o.bosses 0..1 (feuillage, éponge)
 *  f.tore(R,r,o)             centré, couché (axe 'y') ; o.axe, o.cotes, o.tube, o.arc:[a0,a1]
 *  f.prisme(profil,h,o)      profil [[x,y]…] (creux admis), épais de h, centré en z ; o.axe 'z' | 'x' (profil lu [z,y]) | 'y' (profil lu [x,z], posé sur y)
 *  f.tole(points,ep,o)       la même chose, mince
 *  f.tour(profil,o)          profil [[rayon,y]…] de bas en haut, tourné autour de y ; o.cotes, o.arc
 *  f.barre(a,b,r,o)          tige entre deux points ; o.r2 ; o.cotes (4 = carrée) · f.tube(points,r,o) : le long d'une ligne
 *  f.toit(l,h,p,o)           deux pentes, faîtage selon x, posé sur y ; o.epaisseur, o.debord, o.pignon (couleur du triangle, sinon ouvert)
 *  f.face(points,o)          polygone convexe, sens direct vu de face · f.maille(positions,index,o) : libre
 *  f.roue(r,ep,o)            centrée, axe z (o.axe) : jante, boudin, o.rayons, o.moyeu, o.couleur, o.jante
 *  f.balayage(reperes,profil,o) : un profil poussé le long d'une ligne (rails, murs, tuyaux plats)
 *  f.texte('GARE',{h, couleur, max, lueur, x,y,z,ry}) : lettres plates, centrées, tournées vers +z (accents compris), `max` = largeur à ne pas dépasser
 *  f.groupe({x,y,z,rx,ry,rz,ech},fn)   · f.miroir('x'|'z',fn) : fait deux fois, la seconde en miroir
 *  f.couleur(c), f.lisse(oui), f.menu(oui) : réglages courants     · f.fin() → { geometrie, triangles, boite:{ min, max } }
 *  geometrie = { position, normale(i8×4), trait(i8×4), couleur(u8×4 : rvb + n° de teinte), matiere(u8×4 : brille, lueur, souple, motif), index, nPrincipal, indexTrait, nTraitPrincipal }
 */
(function (R) {
'use strict';
const GR = R.GR = R.GR || {}, PI = Math.PI, sin = Math.sin, cos = Math.cos;

const cacheC = new Map();
const lireCouleur = (c) => { let r = cacheC.get(c); if (r) return r;
  if (typeof c !== 'string') throw new Error('couleur attendue : ' + c);
  if (c[0] === '$') { const [n, k] = c.slice(1).split('*'), g = Math.max(0, Math.min(255, Math.round((k ? +k : 1) * 128))); r = [g, g, g, +n]; }
  else { const h = c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c, n = parseInt(h.slice(1), 16); r = [n >> 16 & 255, n >> 8 & 255, n & 255, 0]; }
  cacheC.set(c, r); return r; };
GR.ton = (c, k) => { if (c[0] === '$') { const [n, m] = c.split('*'); return n + '*' + ((m ? +m : 1) * (k > 0 ? 1 + k : 1 + k)).toFixed(3); } const [r, v, b] = lireCouleur(c), f = (x) => Math.max(0, Math.min(255, Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k)))); return '#' + ((1 << 24) | (f(r) << 16) | (f(v) << 8) | f(b)).toString(16).slice(1); };
GR.hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* matrices 3×4 rangées par lignes : [a b c x, d e f y, g h i z] */
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mul = (A, B) => { const M = new Array(12); for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) M[l * 4 + c] = A[l * 4] * B[c] + A[l * 4 + 1] * B[4 + c] + A[l * 4 + 2] * B[8 + c] + (c === 3 ? A[l * 4 + 3] : 0); return M; };
const poser = (o) => { const a = o.rx || 0, b = o.ry || 0, c = o.rz || 0, e = o.ech == null ? 1 : o.ech, ex = Array.isArray(e) ? e[0] : e, ey = Array.isArray(e) ? e[1] : e, ez = Array.isArray(e) ? e[2] : e;
  const cx = cos(a), sx = sin(a), cy = cos(b), sy = sin(b), cz = cos(c), sz = sin(c);
  return [(cy * cz + sy * sx * sz) * ex, (cz * sy * sx - cy * sz) * ey, cx * sy * ez, o.x || 0, cx * sz * ex, cx * cz * ey, -sx * ez, o.y || 0, (cy * sx * sz - cz * sy) * ex, (sy * sz + cy * cz * sx) * ey, cx * cy * ez, o.z || 0]; };
GR.matrice = poser; GR.composer = mul;
/* motifs dessinés par le nuanceur, sans image (o.motif ou f.motif(nom)) : bois veiné (selon y, x ou z), plancher, lambris, brique, carreaux de tissu, papier peint, ardoise, feutre */
GR.MOTIFS = ['', 'boisy', 'boisx', 'boisz', 'plancher', 'lambris', 'brique', 'carreaux', 'papier', 'tuiles', 'pierre', 'ciel', 'rayures'];

const ears = (P) => { /* découpe d'un polygone simple, sens direct */
  const n = P.length, V = []; let aire = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; aire += a[0] * b[1] - b[0] * a[1]; } for (let i = 0; i < n; i++) V.push(aire > 0 ? i : n - 1 - i);
  const T = [], x = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let garde = n * n;
  while (V.length > 3 && garde--) { let ok = false; for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (x(P[a], P[b], P[c]) <= 1e-9) continue; let vide = true; for (const q of V) if (q !== a && q !== b && q !== c && x(P[a], P[b], P[q]) >= -1e-9 && x(P[b], P[c], P[q]) >= -1e-9 && x(P[c], P[a], P[q]) >= -1e-9) { vide = false; break; } if (vide) { T.push(a, b, c); V.splice(i, 1); ok = true; break; } } if (!ok) V.splice(0, 1); }
  if (V.length === 3) T.push(V[0], V[1], V[2]); return { T, direct: aire > 0 }; };

/* lettres au trait (grille 4 × 6), pour les étiquettes et les enseignes */
const LETTRES = { A: '06,02,20,42,46|04,44', B: '00,06|00,30,41,42,33,03|33,44,45,36,06', C: '41,30,10,01,05,16,36,45', D: '00,06,26,44,42,20,00', E: '40,00,06,46|03,33', F: '40,00,06|03,33', G: '41,30,10,01,05,16,36,45,43,23', H: '00,06|40,46|03,43', I: '20,26', J: '40,45,36,16,05', K: '00,06|40,03,46', L: '00,06,46', M: '06,00,23,40,46', N: '06,00,46,40', O: '10,30,41,45,36,16,05,01,10', P: '06,00,30,41,42,33,03', Q: '10,30,41,45,36,16,05,01,10|24,46', R: '06,00,30,41,42,33,03|23,46', S: '41,30,10,01,02,13,33,44,45,36,16,05', T: '00,40|20,26', U: '00,05,16,36,45,40', V: '00,26,40', W: '00,16,22,36,40', X: '00,46|40,06', Y: '00,23,40|23,26', Z: '00,40,06,46', '0': '10,30,41,45,36,16,05,01,10', '1': '11,20,26', '2': '01,10,30,41,42,06,46', '3': '00,40,22,33,44,45,36,16,05', '4': '36,30,04,44', '5': '40,00,02,32,43,45,36,06', '6': '30,12,04,05,16,36,45,44,33,13', '7': '00,40,16', '8': '10,30,41,42,33,13,02,01,10|13,04,05,16,36,45,44,33', '9': '43,23,12,01,10,30,41,42,34,16', '&': '46,11,10,20,31,04,05,16,26,44', "'": '20,21', '-': '13,33', '.': '25,26', '!': '20,24|25,26', '?': '01,10,30,41,42,23,24|25,26' };
const LARG = { I: .5, '1': .6, '.': .4, "'": .4, '!': .4, M: 1.2, W: 1.2, ' ': .6 };
GR.forme = () => {
  /* GR.finesse > 1 (brique cabine, pour ce qu'on voit de tout près) : plus de côtés, arêtes adoucies d'un petit biseau, normales lissées. 1 : rien ne change. */
  const fine = (GR.finesse || 1) > 1, cotesF = (n, r) => (fine && n > 4 ? Math.max(n, Math.min(28, Math.round(12 + r * 7))) : n);
  const P = [], N = [], C = [], Mt = [], Pi = [], I = [], F = []; /* F : drapeaux par triangle (1 menu, 2 sans trait) */
  let M = ID, coul = '#cfc4b0', lisse = true, menu = false, piece = 0; const pile = [];
  let cT, mB, mL, mS, mM, drap, base, motif = 0;
  const debut = (o) => { o = o || {}; pile.push(M); if (o.x || o.y || o.z || o.rx || o.ry || o.rz || o.ech) M = mul(M, poser(o)); cT = lireCouleur(o.couleur || coul); mB = Math.round(255 * (o.brille || 0)); mL = Math.round(255 * (o.lueur || 0)); mS = Math.round(255 * (o.souple || 0)); mM = o.motif ? GR.MOTIFS.indexOf(o.motif) : motif; drap = ((o.menu == null ? menu : o.menu) ? 1 : 0) | (o.trait === false ? 2 : 0); base = P.length / 3; piece++; return o; };
  const finir = () => { M = pile.pop(); return f; };
  const som = (x, y, z, nx, ny, nz, c) => { const m = M; P.push(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]);
    /* normale : cofacteurs (étirements compris) */
    const a = (m[5] * m[10] - m[6] * m[9]) * nx + (m[6] * m[8] - m[4] * m[10]) * ny + (m[4] * m[9] - m[5] * m[8]) * nz, b = (m[2] * m[9] - m[1] * m[10]) * nx + (m[0] * m[10] - m[2] * m[8]) * ny + (m[1] * m[8] - m[0] * m[9]) * nz, d = (m[1] * m[6] - m[2] * m[5]) * nx + (m[2] * m[4] - m[0] * m[6]) * ny + (m[0] * m[5] - m[1] * m[4]) * nz;
    const s = det(m) < 0 ? -1 : 1, l = s / (Math.hypot(a, b, d) || 1); N.push(a * l, b * l, d * l); const q = c || cT; C.push(q[0], q[1], q[2], q[3]); Mt.push(mB, mL, mS, mM); Pi.push(piece); return P.length / 3 - 1; };
  const det = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
  const tri = (a, b, c) => { if (det(M) < 0) I.push(a, c, b); else I.push(a, b, c); F.push(drap); };
  const poly = (pts, c) => { /* convexe, à plat */ const [a, b, d] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]; let vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (Math.hypot(nx, ny, nz) < 1e-9 && pts[3]) { const e = pts[3]; vx = e[0] - a[0]; vy = e[1] - a[1]; vz = e[2] - a[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; } const l = Math.hypot(nx, ny, nz) || 1, i0 = P.length / 3; for (const p of pts) som(p[0], p[1], p[2], nx / l, ny / l, nz / l, c); for (let i = 2; i < pts.length; i++) tri(i0, i0 + i - 1, i0 + i); };
  const tourner = (axe) => (axe === 'x' ? { rz: -PI / 2 } : axe === 'z' ? { rx: PI / 2 } : null);
  const revolution = (prof, n, arc, doux, fermer) => { const a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : PI * 2;
    for (let j = 1; j < prof.length; j++) { const [r0, y0] = prof[j - 1], [r1, y1] = prof[j], dy = y1 - y0, dr = r1 - r0, L = Math.hypot(dy, dr); if (L < 1e-6) continue; let n0 = [dy / L, -dr / L], n1 = n0; /* arête douce si l'angle est faible */
      if (doux) { const vo = (k) => { const a = prof[k - 1], b = prof[k], c = prof[k + 1]; if (!a || !c) return null; const u = [b[1] - a[1], a[0] - b[0]], v = [c[1] - b[1], b[0] - c[0]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, x = u[0] / lu + v[0] / lv, y = u[1] / lu + v[1] / lv, l = Math.hypot(x, y); return l > 1.55 ? [x / l, y / l] : null; }; n0 = vo(j - 1) || n0; n1 = vo(j) || n1; }
      const i0 = P.length / 3; if (lisse) { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, s = sin(a), c = cos(a); som(s * r0, y0, c * r0, s * n0[0], n0[1], c * n0[0]); som(s * r1, y1, c * r1, s * n1[0], n1[1], c * n1[0]); } for (let i = 0; i < n; i++) { const k = i0 + i * 2; if (r0 > 1e-6) tri(k, k + 2, k + 1 + (r1 > 1e-6 ? 2 : 0)); if (r1 > 1e-6) tri(k, k + 3, k + 1); } }
      else for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, q = [[sin(a) * r0, y0, cos(a) * r0], [sin(b) * r0, y0, cos(b) * r0], [sin(b) * r1, y1, cos(b) * r1], [sin(a) * r1, y1, cos(a) * r1]]; if (r0 < 1e-6) q.splice(1, 1); else if (r1 < 1e-6) q.splice(3, 1); poly(q); } }
    if (arc && fermer) { const pf = prof.map(([r, y]) => [r, y]); for (const [a, s] of [[a0, 1], [a1, -1]]) { const q = pf.map(([r, y]) => [sin(a) * r, y, cos(a) * r]); if (s > 0) q.reverse(); poly(q); } } };
  const cercle = (n, cx, cy, r) => { const q = []; for (let i = 0; i < n; i++) q.push([cx + cos(i / n * PI * 2) * r, cy + sin(i / n * PI * 2) * r]); return q; };

  const f = {
    boite(l, h, p, o) { o = debut(o); const y0 = o.centre ? -h / 2 : 0, y1 = y0 + h, l2 = o.l2 == null ? l : o.l2, p2 = o.p2 == null ? p : o.p2, dx = o.dx || 0, dz = o.dz || 0, mince = Math.min(l, h, p), b = Math.min(o.biseau || (fine && mince >= .35 ? Math.min(.22, mince * .14) : 0), l / 2.01, h / 2.01, p / 2.01);
      if (!b) { const a = [[-l / 2, y0, p / 2], [l / 2, y0, p / 2], [l / 2, y0, -p / 2], [-l / 2, y0, -p / 2]], h_ = [[dx - l2 / 2, y1, dz + p2 / 2], [dx + l2 / 2, y1, dz + p2 / 2], [dx + l2 / 2, y1, dz - p2 / 2], [dx - l2 / 2, y1, dz - p2 / 2]];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; poly([a[i], a[j], h_[j], h_[i]]); } if (o.dessous !== false) poly([a[3], a[2], a[1], a[0]]); if (l2 > 1e-4 && p2 > 1e-4) poly(h_, o.dessus && lireCouleur(o.dessus)); }
      else { const pt = (sx, sy, sz, k) => { const L = sy > 0 ? l2 : l, W = sy > 0 ? p2 : p, ox = sy > 0 ? dx : 0, oz = sy > 0 ? dz : 0; return [ox + sx * (L / 2 - (k === 0 ? 0 : b)), sy > 0 ? y1 - (k === 1 ? 0 : b) : y0 + (k === 1 ? 0 : b), oz + sz * (W / 2 - (k === 2 ? 0 : b))]; };
        const dir = (pts, nx, ny, nz, c) => { const [A, B, D] = pts, u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], q = (u[1] * v[2] - u[2] * v[1]) * nx + (u[2] * v[0] - u[0] * v[2]) * ny + (u[0] * v[1] - u[1] * v[0]) * nz; poly(q < 0 ? pts.slice().reverse() : pts, c); };
        const S = [-1, 1]; for (const s of S) { dir([pt(s, -1, -1, 0), pt(s, 1, -1, 0), pt(s, 1, 1, 0), pt(s, -1, 1, 0)], s, 0, 0); dir([pt(-1, s, -1, 1), pt(1, s, -1, 1), pt(1, s, 1, 1), pt(-1, s, 1, 1)], 0, s, 0, s > 0 && o.dessus ? lireCouleur(o.dessus) : null); dir([pt(-1, -1, s, 2), pt(1, -1, s, 2), pt(1, 1, s, 2), pt(-1, 1, s, 2)], 0, 0, s); }
        for (const a of S) for (const c of S) { dir([pt(a, c, -1, 0), pt(a, c, 1, 0), pt(a, c, 1, 1), pt(a, c, -1, 1)], a, c, 0); dir([pt(a, -1, c, 0), pt(a, 1, c, 0), pt(a, 1, c, 2), pt(a, -1, c, 2)], a, 0, c); dir([pt(-1, a, c, 1), pt(1, a, c, 1), pt(1, a, c, 2), pt(-1, a, c, 2)], 0, a, c); for (const e of S) dir([pt(a, c, e, 0), pt(a, c, e, 1), pt(a, c, e, 2)], a, c, e); } }
      return finir(); },
    cylindre(r1, r2, h, o) { o = debut(o); const t = tourner(o.axe); if (t) M = mul(M, poser(t)); const c = t || o.centre, y0 = c ? -h / 2 : 0, p = [[0, y0], [r1, y0], [r2, y0 + h], [0, y0 + h]]; if (o.ouvert) { p.shift(); p.pop(); } revolution(p, cotesF(o.cotes || 12, Math.max(r1, r2)), o.arc, false, true); return finir(); },
    sphere(r, o) { o = debut(o); const n = o.bosses ? (fine ? Math.max(12, o.cotes || 12) : o.cotes || 12) : cotesF(o.cotes || 12, r), m = fine ? Math.max(o.etages || 4, Math.round(n * .6)) : o.etages || Math.max(4, Math.round(n * .6)), ex = o.ex || 1, ey = o.ey || 1, ez = o.ez || 1, a0 = o.demi ? 0 : -PI / 2; M = mul(M, poser({ ech: [ex, ey, ez] }));
      if (o.bosses) { const i0 = P.length / 3, g = GR.hasard(o.graine || 7), D = []; for (let j = 0; j <= m; j++) { const a = a0 + (PI / 2 - a0) * j / m, L = []; for (let i = 0; i < n; i++) L.push(j === 0 && !o.demi || j === m ? 0 : g()); if (j === 0 || j === m) L.fill(g()); D.push(L); }
          const pt = (i, j) => { const a = a0 + (PI / 2 - a0) * j / m, b = (i % n + (j % 2) * .5) / n * PI * 2, k = r * (1 + (D[j][i % n] - .5) * o.bosses); return [cos(a) * sin(b) * k, sin(a) * k, cos(a) * cos(b) * k]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1), dec = j % 2; /* rangs en quinconce */ if (j > 0 || o.demi) dec ? poly([a, b, c]) : poly([a, b, d]); if (j < m - 1) dec ? poly([a, c, d]) : poly([b, c, d]); else if (!dec) ; } if (o.demi) poly(Array.from({ length: n }, (_, i) => pt(n - 1 - i, 0))); void i0; }
      else { const p = []; for (let j = 0; j <= m; j++) { const a = a0 + (PI / 2 - a0) * j / m; p.push([j === m || (j === 0 && !o.demi) ? 0 : cos(a) * r, sin(a) * r]); } if (o.demi) p.unshift([0, 0]); revolution(p, n, o.arc, lisse); } return finir(); },
    tore(R_, r, o) { o = debut(o); const t = tourner(o.axe); if (t) M = mul(M, poser(t)); const n = cotesF(o.cotes || 16, R_), m = fine ? Math.max(8, o.tube || 8) : o.tube || 8, a0 = o.arc ? o.arc[0] : 0, a1 = o.arc ? o.arc[1] : PI * 2, i0 = P.length / 3;
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; for (let j = 0; j <= m; j++) { const b = j / m * PI * 2, k = R_ + cos(b) * r; som(sin(a) * k, sin(b) * r, cos(a) * k, sin(a) * cos(b), sin(b), cos(a) * cos(b)); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i0 + i * (m + 1) + j; tri(k, k + m + 1, k + m + 2); tri(k, k + m + 2, k + 1); }
      if (o.arc) for (const [a, s] of [[a0, 1], [a1, -1]]) { const q = []; for (let j = 0; j < m; j++) { const b = s * j / m * PI * 2, k = R_ + cos(b) * r; q.push([sin(a) * k, sin(b) * r, cos(a) * k]); } poly(q.reverse()); } return finir(); },
    prisme(pr, h, o) { o = debut(o); const ax = o.axe || 'z'; if (ax === 'x') M = mul(M, poser({ ry: -PI / 2 })), pr = pr.map(([z, y]) => [z, y]); else if (ax === 'y') M = mul(mul(M, poser({ rx: -PI / 2, y: h / 2 })), ID), pr = pr.map(([x, z]) => [x, -z]);
      const { T, direct } = ears(pr), Q = direct ? pr : pr.slice().reverse(), n = pr.length; for (const s of [1, -1]) { const i0 = P.length / 3; for (const q of pr) som(q[0], q[1], s * h / 2, 0, 0, s, s > 0 && o.devant ? lireCouleur(o.devant) : null); for (let i = 0; i < T.length; i += 3) s > 0 ? tri(i0 + T[i], i0 + T[i + 1], i0 + T[i + 2]) : tri(i0 + T[i], i0 + T[i + 2], i0 + T[i + 1]); }
      const tr = o.tranche ? lireCouleur(o.tranche) : null; if (o.doux) { const nn = Q.map((q, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }), i0 = P.length / 3; for (let i = 0; i <= n; i++) { const q = Q[i % n], v = nn[i % n]; som(q[0], q[1], h / 2, v[0], v[1], 0, tr); som(q[0], q[1], -h / 2, v[0], v[1], 0, tr); } for (let i = 0; i < n; i++) { const k = i0 + i * 2; tri(k, k + 1, k + 3); tri(k, k + 3, k + 2); } }
      else for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % n]; poly([[a[0], a[1], h / 2], [a[0], a[1], -h / 2], [b[0], b[1], -h / 2], [b[0], b[1], h / 2]], tr); } return finir(); },
    tole(pr, e, o) { return f.prisme(pr, e, o); },
    tour(prof, o) { o = debut(o); const p = prof.slice(); if (!o.ouvert) { if (p[0][0] > 1e-6) p.unshift([0, p[0][1]]); if (p[p.length - 1][0] > 1e-6) p.push([0, p[p.length - 1][1]]); } const t = tourner(o.axe); if (t) M = mul(M, poser(t)); revolution(p, cotesF(o.cotes || 12, Math.max(...prof.map((q) => q[0]))), o.arc, o.doux !== false); return finir(); },
    barre(a, b, r, o) { return f.tube([a, b], r, Object.assign({ cotes: 5 }, o)); },
    tube(pts, r, o) { o = debut(o); const n0 = o.cotes || 6, n = fine && n0 > 4 ? (r >= .2 ? Math.min(12, n0 * 2) : Math.max(n0, 6)) : n0, L = pts.length, r2 = o.r2 == null ? r : o.r2; let ux = null, anneaux = [];
      for (let i = 0; i < L; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(L - 1, i + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t = t.map((x) => x / l); if (!ux) ux = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; const d = ux[0] * t[0] + ux[1] * t[1] + ux[2] * t[2]; ux = [ux[0] - d * t[0], ux[1] - d * t[1], ux[2] - d * t[2]]; l = Math.hypot(...ux) || 1; ux = ux.map((x) => x / l); const v = [t[1] * ux[2] - t[2] * ux[1], t[2] * ux[0] - t[0] * ux[2], t[0] * ux[1] - t[1] * ux[0]], k = r + (r2 - r) * i / (L - 1), an = []; const dec = n === 4 ? PI / 4 : 0; for (let j = 0; j < n; j++) { const w = j / n * PI * 2 + dec, c = cos(w), s = sin(w), nx = ux[0] * c + v[0] * s, ny = ux[1] * c + v[1] * s, nz = ux[2] * c + v[2] * s; an.push([pts[i][0] + nx * k, pts[i][1] + ny * k, pts[i][2] + nz * k, nx, ny, nz]); } anneaux.push(an); }
      if (n > 4 && lisse) { const i0 = P.length / 3; for (const an of anneaux) for (let j = 0; j <= n; j++) { const q = an[j % n]; som(...q); } for (let i = 0; i < L - 1; i++) for (let j = 0; j < n; j++) { const k = i0 + i * (n + 1) + j; tri(k, k + 1, k + n + 2); tri(k, k + n + 2, k + n + 1); } }
      else for (let i = 0; i < L - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; poly([anneaux[i][j], anneaux[i][k], anneaux[i + 1][k], anneaux[i + 1][j]]); }
      if (o.ouvert !== true) { poly(anneaux[0].slice().reverse()); poly(anneaux[L - 1]); } return finir(); },
    /* reperes : [[x,y,z, bx,by,bz (côté), nx,ny,nz (haut)]…] ; profil : [[côté,haut]…] de gauche à droite pour une face vers le haut ; o.k(i,n) → échelle du profil au repère i */
    balayage(rep, prof, o) { o = debut(o); const n = rep.length, ferme = o.boucle; for (let j = 1; j < prof.length; j++) { const [a, b] = prof[j - 1], [c, d] = prof[j], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = -(d - b) / l, w = (c - a) / l, i0 = P.length / 3; for (const r of rep) { const nx = r[3] * u + r[6] * w, ny = r[4] * u + r[7] * w, nz = r[5] * u + r[8] * w; som(r[0] + r[3] * a + r[6] * b, r[1] + r[4] * a + r[7] * b, r[2] + r[5] * a + r[8] * b, nx, ny, nz); som(r[0] + r[3] * c + r[6] * d, r[1] + r[4] * c + r[7] * d, r[2] + r[5] * c + r[8] * d, nx, ny, nz); } for (let i = 0; i < n - 1; i++) { const k = i0 + i * 2; tri(k, k + 1, k + 3); tri(k, k + 3, k + 2); } } void ferme; return finir(); },
    toit(l, h, p, o) { o = o || {}; const e = o.epaisseur == null ? .4 : o.epaisseur, d = o.debord || 0, k = 2 * h / p, z = p / 2 + d; f.groupe(o, () => { const q = Object.assign({}, o, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, ech: 1, axe: 'x' }), v = e * Math.hypot(1, k); f.prisme([[-z, -d * k], [0, h], [z, -d * k], [z, -d * k + v], [0, h + v], [-z, -d * k + v]], l + 2 * d, q); if (o.pignon) f.prisme([[-p / 2, 0], [p / 2, 0], [0, h]], l - .02, Object.assign({}, q, { couleur: o.pignon })); }); return f; },
    face(pts, o) { debut(o); poly(pts); return finir(); },
    maille(pos, idx, o) { debut(o); for (let i = 0; i < idx.length; i += 3) poly([0, 1, 2].map((k) => { const q = idx[i + k] * 3; return [pos[q], pos[q + 1], pos[q + 2]]; })); return finir(); },
    roue(r, ep, o) { o = o || {}; const c = o.couleur || '#8d3b34', j = o.jante || '#d9d2c4', n = o.cotes || 12; f.groupe({ x: o.x, y: o.y, z: o.z, ry: o.axe === 'x' ? PI / 2 : 0, rx: o.axe === 'y' ? -PI / 2 : 0 }, () => { const s = o.envers ? -1 : 1;
      f.tour([[r * 1.12, -ep / 2], [r * 1.12, -ep * .2], [r, -ep * .2], [r, ep / 2], [r * .78, ep / 2], [r * .78, ep * .3]], { rx: s * PI / 2, cotes: n, couleur: j, brille: .6, doux: false, ouvert: true });
      f.tour([[0, -ep * .5], [r * 1.12, -ep * .5]], { rx: s * PI / 2, cotes: n, couleur: GR.ton(c, -.5), trait: false, ouvert: true, menu: true }); f.tour([[r * .79, ep * .3], [0, ep * .3]], { rx: s * PI / 2, cotes: n, couleur: o.rayons ? GR.ton(c, -.55) : c, trait: false, ouvert: true });
      if (o.rayons) for (let i = 0; i < o.rayons; i++) { const a = i / o.rayons * PI * 2; f.boite(r * .13, r * .8, ep * .16, { x: 0, z: s * ep * .6, rz: a, couleur: c, trait: false }); }
      f.cylindre(r * .24, r * .24, ep * .4, { axe: 'z', z: s * ep * .5, cotes: 6, couleur: o.moyeu || GR.ton(c, .25), trait: false, menu: true }); }); return f; },
    groupe(o, fn) { const g = M, c0 = coul, m0 = menu, l0 = lisse; M = mul(M, poser(o || {})); if (o && o.couleur) coul = o.couleur; if (o && o.menu != null) menu = o.menu; fn(f); M = g; coul = c0; menu = m0; lisse = l0; return f; },
    sousMatrice(m, fn) { const g = M; M = mul(M, m); fn(f); M = g; return f; },
    miroir(axe, fn) { fn(f, 1); const g = M; M = mul(M, axe === 'x' ? [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0]); fn(f, -1); M = g; return f; },
    couleur(c) { coul = c; return f; }, lisse(b) { lisse = b !== false; return f; }, menu(b) { menu = b !== false; return f; }, motif(m) { motif = m ? GR.MOTIFS.indexOf(m) : 0; return f; }, cercle,
    texte(t, o) { o = o || {}; const h = o.h || 2, e = o.gras || .17, ep = o.ep || .12, lg = (c) => h * (LARG[c] || 1) * .62, sans = t.toUpperCase().split('').map((c) => { const n = c.normalize('NFD'); return [n[0], n[1]]; }); let W = -h * .22; for (const [c] of sans) W += lg(c) + h * .22; const k = o.max && W > o.max ? o.max / W : 1; f.groupe({ x: o.x, y: o.y, z: o.z, rx: o.rx, ry: o.ry, rz: o.rz, ech: k }, () => { let x = -W / 2; const q = { couleur: o.couleur || '#3a2a24', trait: false, menu: o.menu !== false, dessous: false, lueur: o.lueur };
      const trait = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0) + h * e, a = Math.atan2(y1 - y0, x1 - x0); f.groupe({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, rz: a }, () => { const l = L / 2, m = h * e / 2; f.face([[-l, -m, ep], [l, -m, ep], [l, m, ep], [-l, m, ep]], q); }); };
      for (const [c, acc] of sans) { const w = lg(c), g = LETTRES[c]; if (g) for (const tr of g.split('|')) { const p = tr.split(',').map((s) => [x + s[0] / 4 * w, h / 2 - s[1] / 6 * h]); for (let i = 1; i < p.length; i++) trait(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); } if (acc) { const s = acc === '\u0301' ? 1 : acc === '\u0300' ? -1 : 0, m = x + w / 2, y = h * .72; if (s) trait(m - s * w * .15, y - h * .05, m + s * w * .2, y + h * .06); else { trait(m - w * .25, y - h * .05, m, y + h * .05); trait(m, y + h * .05, m + w * .25, y - h * .05); } } x += w + h * .22; } }); return f; },
    fin() { const n = P.length / 3, nt = I.length / 3, T = new Float32Array(n * 3), cle = new Map();
      if (fine) { /* normales lissées : les sommets confondus d'une même pièce partagent leur normale tant que l'angle reste doux */
        const g = new Map(), K = (i) => Pi[i] + '|' + Math.round(P[i * 3] * 300) + '|' + Math.round(P[i * 3 + 1] * 300) + '|' + Math.round(P[i * 3 + 2] * 300);
        for (let i = 0; i < n; i++) { const k = K(i); let L = g.get(k); if (!L) g.set(k, L = []); L.push(i); }
        const av = N.slice(); for (const L of g.values()) if (L.length > 1) for (const i of L) { let a = 0, b = 0, c = 0; for (const j of L) if (av[i * 3] * av[j * 3] + av[i * 3 + 1] * av[j * 3 + 1] + av[i * 3 + 2] * av[j * 3 + 2] > .45) { a += av[j * 3]; b += av[j * 3 + 1]; c += av[j * 3 + 2]; } const l = Math.hypot(a, b, c) || 1; N[i * 3] = a / l; N[i * 3 + 1] = b / l; N[i * 3 + 2] = c / l; } }
      /* directions du trait : moyenne des normales des sommets confondus d'une même pièce, chaque normale comptée une fois */
      const id = new Int32Array(n); let ng = 0; const S = []; for (let i = 0; i < n; i++) { const k = Pi[i] + '|' + Math.round(P[i * 3] * 200) + '|' + Math.round(P[i * 3 + 1] * 200) + '|' + Math.round(P[i * 3 + 2] * 200); let g = cle.get(k); if (g == null) { g = ng++; cle.set(k, g); S.push([]); } id[i] = g; const L = S[g], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; if (!L.some((q) => q[0] * a + q[1] * b + q[2] * c > .97)) L.push([a, b, c]); }
      for (let i = 0; i < n; i++) { const L = S[id[i]]; let a = 0, b = 0, c = 0; for (const q of L) { a += q[0]; b += q[1]; c += q[2]; } let l = Math.hypot(a, b, c); if (l < .15) { a = N[i * 3]; b = N[i * 3 + 1]; c = N[i * 3 + 2]; l = 1; } T[i * 3] = a / l; T[i * 3 + 1] = b / l; T[i * 3 + 2] = c / l; }
      const i8 = (A) => { const r = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) r[i * 4 + k] = Math.max(-127, Math.min(127, Math.round(A[i * 3 + k] * 127))); return r; };
      const mat = new Uint8Array(n * 4), ix = [[], []], it = [[], []]; for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) mat[i * 4 + k] = Mt[i * 4 + k]; } for (let i = 0; i < nt; i++) { const m = F[i] & 1; ix[m].push(I[i * 3], I[i * 3 + 1], I[i * 3 + 2]); if (!(F[i] & 2)) it[m].push(I[i * 3], I[i * 3 + 1], I[i * 3 + 2]); }
      const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const k = i % 3; if (P[i] < min[k]) min[k] = P[i]; if (P[i] > max[k]) max[k] = P[i]; }
      return { geometrie: { position: new Float32Array(P), normale: i8(N), trait: i8(T), couleur: new Uint8Array(C), matiere: mat, index: new Uint32Array(ix[0].concat(ix[1])), nPrincipal: ix[0].length, indexTrait: new Uint32Array(it[0].concat(it[1])), nTraitPrincipal: it[0].length }, triangles: nt, boite: { min, max } }; }
  };
  return f;
};

/* ── le registre des modèles ──
 *  GR.modele(id, { nom, famille, taille:[l,h,p], fabrique(f, o), couleurs:['#…','#…','#…'],
 *     parties: { nom: { genre:'roue'|'bielle'|'porte'|'tourne'|…, fabrique(f, o), poses:[{ x,y,z, rx,ry,rz, … }], rayon? } },     une partie mobile est modelée autour de SON pivot, puis placée par `poses`
 *     ancrages: { cheminee:[x,y,z], attelageAv, attelageAr, siege, phare … } })
 *  Véhicules : l'avant regarde +x, y = 0 au sommet du rail, z = 0 dans l'axe. Objets : posés sur y = 0, façade vers +z. */
GR.modeles = GR.modeles || {}; const faits = new Map();
GR.modele = (id, d) => { d.id = id; GR.modeles[id] = d; for (const k of [...faits.keys()]) if (k.startsWith(id + '|')) faits.delete(k); return d; };
/* solide d'un modèle (ou d'une de ses parties), gardé en mémoire ; o = options de fabrication */
GR.origine = new WeakMap(); /* d'où vient un solide : [id, partie, options] (pour le refaire plus fin) */
GR.solide = (id, partie, o) => { const fine = (GR.finesse || 1) > 1, cle = id + '|' + (partie || '') + '|' + (o ? JSON.stringify(o) : '') + (fine ? '|F' : ''); let s = faits.get(cle); if (!s) { const d = GR.modeles[id]; if (!d) return null; const f = GR.forme(); (partie ? d.parties[partie] : d).fabrique(f, o || {}); s = f.fin(); faits.set(cle, s); GR.origine.set(s, [id, partie, o]); } return s; };
if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);

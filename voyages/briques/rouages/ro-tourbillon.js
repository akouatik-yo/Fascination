/* Le Temps des rouages — la montre à tourbillon.
   1. RO.petits : petite scène de pièces taillées à part, placées par matrices (partagée avec ro-calcul.js, appelée seulement en marche).
   2. Le calcul (pur, essayable dans Node : essai-petits.mjs). 3. La scène et la vue.
   Unité : un dixième de millimètre. Angles : sens positif = inverse des aiguilles. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
RO.objets = RO.objets || [];
{
const PI = Math.PI, T = 2 * PI, D2R = PI / 180;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), modu = (x, n) => ((x % n) + n) % n;

/* ================= 1. la petite scène ================= */
const P = RO.petits = {};
/* matrices 3×4 en lignes */
const tr = P.tr = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z || 0];
P.rz = (a) => [Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0];
P.rx = (a) => [1, 0, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0];
P.ry = (a) => [Math.cos(a), 0, Math.sin(a), 0, 0, 1, 0, 0, -Math.sin(a), 0, Math.cos(a), 0];
const mul2 = (a, b) => { const o = new Array(12); for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) o[l * 4 + c] = a[l * 4] * b[c] + a[l * 4 + 1] * b[4 + c] + a[l * 4 + 2] * b[8 + c] + (c === 3 ? a[l * 4 + 3] : 0); return o; };
P.mul = (...m) => m.reduce(mul2);
P.scene = () => { const s = { pieces: [], parId: {} }; s.ajoute = (id, dessin, o) => { const p = Object.assign({ id, dessin, m: tr(0, 0, 0), vu: true }, o); s.pieces.push(p); s.parId[id] = p; return p; }; return s; };
/* le dessin complet d'une pièce : les faces de dos sont gardées avec les autres */
const dessiner = (p, M, fin) => { const F = RO.formes; M.mat = F.mat('acier'); M.fini = F.FINIS.trait; p.dessin(M, fin); for (let i = 0; i < M.D.length; i++) M.I.push(M.D[i]); M.D.length = 0; };
P.mailler = (p, fin) => { const M = RO.formes.maille(); dessiner(p, M, fin); return M; };
P.poser = (s) => { const F = RO.formes; F.petit = (M, o, fin) => dessiner(o.piece, M, fin);
  const donnees = s.pieces.map((p) => { const M = P.mailler(p, 0); let R = 1, z0 = 0, z1 = 0; for (let i = 0; i < M.P.length; i += 3) { R = Math.max(R, Math.hypot(M.P[i], M.P[i + 1], M.P[i + 2])); z0 = Math.min(z0, M.P[i + 2]); z1 = Math.max(z1, M.P[i + 2]); } p.R = R; p.z0 = z0; p.z1 = z1; p.tri = M.I.length / 3; return { id: p.id, type: 'petit', p: [0, 0], z: 0, ep: 2, r: R, module: 1, piece: p }; });
  RO.metal.poser({ pieces: donnees, arbres: [], cadrans: [], bati: [] }, { angle: () => 0 });
  const S = RO.metal.scene, parId = {}; for (const e of S.liste) parId[e.id] = e;
  for (const p of s.pieces) { p.e = parId[p.id]; p.e.matrice = new Float32Array(12); p.e.pas = 1e7; /* toujours la version fine */ p.fait = false; }
  s.scene = S; return S; };
/* met les pièces en place avant de rendre ; etend = [zmin, zmax, rayon] de toute la scène */
P.placer = (s, etend) => { for (const p of s.pieces) { const e = p.e, m = p.m; if (!p.vu) { e.matrice.fill(0); e.cx = e.cy = 1e9; e.z = e.z0 = e.z1 = 0; e.r = p.R; continue; } e.matrice.set(m); e.cx = m[3]; e.cy = m[7]; e.z = m[11]; const h = Math.abs(m[8]) * p.R + Math.abs(m[9]) * p.R; e.z0 = m[11] + p.z0 - h; e.z1 = m[11] + p.z1 + h; e.r = p.R; }
  if (etend) { const S = s.scene, b = S.boite; b[0] = b[1] = -etend[2]; b[3] = b[4] = etend[2]; b[2] = etend[0]; b[5] = etend[1]; S.centre[0] = 0; S.centre[1] = 0; S.centre[2] = (etend[0] + etend[1]) / 2; S.rayon = etend[2]; } };
/* une pièce qui se déforme : ses sommets sont réécrits dans les tampons (même nombre, même ordre) */
P.refaire = (s, p, large, passe) => { const gl = RO.gl, F = RO.formes, e = p.e; if (!gl || !e) return; const part = { M: P.mailler(p, 1), rang: e.rang }, b = F.emballer([part]); gl.bindVertexArray(null);
  if (RO.metal.vivante) { RO.metal.vivante(e, b.B, b.I, part.n + part.nD, passe ? passe(b.B) : null, part.nA); if (!large) return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, s.scene.b.vb); for (const q of [e.lo, e.ll, e.l0, e.l1]) if (q.d !== undefined && b.B.byteLength === (p.octets || b.B.byteLength)) gl.bufferSubData(gl.ARRAY_BUFFER, q.d * 32, b.B);
  if (e.pres && !e.vif) { gl.bindBuffer(gl.ARRAY_BUFFER, e.pres.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.B); } p.octets = b.B.byteLength; };
/* caméra : vise, distance, azimut, hauteur, roulis ; donne aussi la projection d'un point sur l'écran (en points) */
P.camera = (c, o) => { const az = o.az || 0, el = o.el || 0, d = o.d, fov = o.fov || 0.42, rl = o.roulis || 0, v = o.vise;
  const local = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], hl = [-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el)];
  const cr = Math.cos(rl), sr = Math.sin(rl), tourne = (a) => [a[0] * cr + a[1] * sr, -a[0] * sr + a[1] * cr, a[2]], q = tourne(local), h = tourne(hl);
  c.vise = [v[0], v[1], v[2]]; c.oeil = [v[0] + q[0] * d, v[1] + q[1] * d, v[2] + q[2] * d]; c.haut = h; c.fov = fov; c.net = d; return c; };
P.ecran = (c, x, y, z) => { if (!c || !c.oeil) return [-1e9, -1e9]; const E = c.oeil, f = [0, 1, 2].map((i) => c.vise[i] - E[i]), n = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= n; const h = c.haut; let r = [f[1] * h[2] - f[2] * h[1], f[2] * h[0] - f[0] * h[2], f[0] * h[1] - f[1] * h[0]]; const nr = Math.hypot(...r); r = r.map((q) => q / nr); const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = [x - E[0], y - E[1], z - E[2]], k = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], t = Math.tan(c.fov / 2), a = RO.lp / RO.hp; return [((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / k / (t * a) + 1) / 2 * RO.lp, (1 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / k / t) / 2 * RO.hp]; };
/* cadre des points dans l'écran, au-dessus des boutons (bas = leur hauteur en points) : rend { vise, d } */
P.cadrer = (pts, o, haut, bas, bord) => { const c = {}, v = [0, 0, 0], t = Math.tan(0.21); for (const p of pts) for (let i = 0; i < 3; i++) v[i] += p[i] / pts.length;
  let d = 2000; for (let n = 0; n < 9; n++) { P.camera(c, { vise: v, d, az: o.az, el: o.el, roulis: o.roulis });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = P.ecran(c, p[0], p[1], p[2]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const ex = (x0 + x1) / 2 - RO.lp / 2, ey = (y0 + y1) / 2 - (haut + RO.hp - bas) / 2, u = 2 * d * t / RO.hp, f = [0, 1, 2].map((i) => (c.vise[i] - c.oeil[i]) / d), h = c.haut, r = [f[1] * h[2] - f[2] * h[1], f[2] * h[0] - f[0] * h[2], f[0] * h[1] - f[1] * h[0]];
    for (let i = 0; i < 3; i++) v[i] += r[i] * ex * u - h[i] * ey * u; d *= Math.max((x1 - x0) / (RO.lp - 2 * bord), (y1 - y0) / (RO.hp - bas - haut)); }
  return { vise: v, d }; };
/* boutons discrets d'une machine : une rangée en bas, un mot en haut à gauche */
P.interface = (id) => { if (typeof document === 'undefined') return null; const el = (t, par, css) => { const e = document.createElement(t); if (css) e.style.cssText = css; par.appendChild(e); return e; };
  if (!document.getElementById('ro-style-petits')) { const st = el('style', document.head); st.id = 'ro-style-petits'; st.textContent = '@media (max-height:480px){#ro-ui [id^=ro-petits] button{min-height:40px;padding:2px 10px;font-size:12px}#ro-ui [id^=ro-petits] p{font-size:12px}#ro-ui [id^=ro-petits] label{font-size:12px}}'; }
  const racine = document.getElementById('ro-ui') || (() => { const d = el('div', document.body); d.id = 'ro-ui'; return d; })(); for (const vieux of document.querySelectorAll('#ro-petits-' + id)) vieux.remove(); /* jamais deux barres */ const boite = el('div', racine); boite.id = 'ro-petits-' + id; boite.hidden = true;
  const info = el('p', boite, 'position:absolute;left:calc(14px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));margin:0;white-space:pre-line;text-shadow:0 1px 3px #000,0 0 14px #000;color:#e8d5ab;max-width:46vw');
  const bas = el('div', boite, 'position:absolute;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap');
  return { boite, info, hauteur: () => (bas.offsetHeight ? bas.offsetHeight + 14 : 62),
    bouton(texte, f) { const b = el('button', bas); b.type = 'button'; b.textContent = texte; RO.appui ? RO.appui(b, f) : b.addEventListener('click', () => f(b)); return b; },
    curseur(nom, f, v) { const l = el('label', bas, 'display:flex;gap:6px;align-items:center;pointer-events:auto'), s = el('span', l), i = el('input', l, 'width:min(190px,22vw);accent-color:#c9983f'); s.textContent = nom; i.type = 'range'; i.min = '0'; i.max = '1000'; i.value = String(Math.round((v || 0) * 1000)); i.setAttribute('aria-label', nom); i.addEventListener('input', () => f(Number(i.value) / 1000)); return { entree: i, nom: s }; },
    montrer(v) { boite.hidden = !v; } }; };

/* ================= 2. le calcul du tourbillon ================= */
const G = {
  f0: 2.5, levee: 26 * D2R, recul: 0.5, chute: 1.5, /* degrés de roue */
  cage: 100, R: 28, dEch: 66, rp: 5.7, H: 12,
  zFixe: 80, pEch: 8, mFixe: 1.5,
  /* le rouage : barillet 96 → pignon 12 ; centre 80 → pignon 10 ; moyenne 75 → pignon de cage 10 */
  zBar: 96, pCentre: 12, zCentre: 80, pMoy: 10, zMoy: 75, pCage: 10, mCage: 2.6, mMoy: 2.2, mBar: 2.2,
  reserveH: 48, mu: 0.02, vis: 8, inertieVis: 0.0033,
};
G.E = G.R / Math.cos(30 * D2R); G.D = G.dEch - G.E;
const fourche = (th) => -Math.atan2(G.rp * Math.sin(th), G.D - G.rp * Math.cos(th));
G.phi0 = -fourche(G.levee);
const Q = { G };
Q.fourche = (th) => fourche(borne(th, -G.levee, G.levee));
/* progression de la roue (degrés, de 0 à 12) selon la course de la fourchette u de 0 à 1 : recul, impulsion, chute, repos */
Q.avance = (u) => { const r = G.recul, c = G.chute; if (u <= 0) return 0; if (u < 0.18) return -r * u / 0.18; if (u < 0.74) return -r + (12 - c + r) * (u - 0.18) / 0.56; if (u < 0.8) { const t = (u - 0.74) / 0.06; return 12 - c + c * t * t; } return 12; };
Q.temps = (u) => (u <= 0 ? 'repos' : u < 0.18 ? 'dégagement (la roue recule)' : u < 0.74 ? 'impulsion' : u < 0.8 ? 'chute' : u < 1 ? 'course perdue' : 'repos');
/* un battement K = une demi-oscillation ; th = A sin(phase) */
Q.battement = (phase, A) => { const K = Math.floor((phase + PI / 2) / PI), th = A * Math.sin(phase), f = Q.fourche(th), u = borne((K % 2 === 0 ? G.phi0 - f : f + G.phi0) / (2 * G.phi0), 0, 1); return { K, th, f, u, psi: (12 * K + Q.avance(u)) * D2R }; };
/* les deux palettes : le bec de la dent TRACE la face de la pierre (géométrie exacte par construction), dans le repère de l'ancre */
Q.pierre = (basse) => { const a = (basse ? 210 : 150) * D2R, wx = G.dEch - G.D, locus = [];
  for (let i = 0; i <= 30; i++) { const u = 0.74 * i / 30, fk = basse ? G.phi0 * (1 - 2 * u) : G.phi0 * (2 * u - 1), g = Q.avance(u) * D2R, x = wx + G.R * Math.cos(a - g), y = G.R * Math.sin(a - g), c = Math.cos(-fk), s = Math.sin(-fk); locus.push([x * c - y * s, x * s + y * c]); }
  const o = [Math.cos(a), Math.sin(a)], q0 = locus[0], q1 = locus[locus.length - 1], H = G.H, contour = [[q0[0] + o[0] * H, q0[1] + o[1] * H], ...locus, [q1[0] + o[0] * H, q1[1] + o[1] * H]];
  let aire = 0; for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) aire += (contour[j][0] - contour[i][0]) * (contour[i][1] + contour[j][1]); if (aire < 0) contour.reverse();
  return { contour, o, locus }; };
/* la roue d'échappement : 15 dents, le bec en avant (elle tourne dans le sens des aiguilles) ; dent k au repos à 210° − 24k */
Q.rouEch = () => { const P2 = [], R = G.R; for (let k = 0; k < 15; k++) { const a = 210 + 24 * k; for (const [r, d] of [[R - 7, 2.5], [R, 0], [R - 0.5, 1.6], [R - 3.5, 4.5], [R - 7, 9], [R - 7.2, 14], [R - 7.2, 20]]) P2.push([r * Math.cos((a + d) * D2R), r * Math.sin((a + d) * D2R)]); } return P2; };
const J1 = (x) => { let t = x / 2, s = t; for (let m = 1; m < 24; m++) { t *= -(x * x / 4) / (m * (m + 1)); s += t; } return s; };
Q.J1 = J1;
Q.creer = () => ({ phase: 0, A: 270 * D2R, reserve: 0.62, long: 0, vis: new Array(G.vis).fill(true), arretee: false, debout: false, beta: 0, cage: -0.9, psi: Q.battement(0, 270 * D2R).psi, K: 0, montre: 0, vrai: 0, ech: Q.battement(0, 270 * D2R) });
/* écart de marche : f/f0 (longueur du spiral, vis ôtées) puis balourd quand la montre est debout */
Q.fixe = (st) => { let n = 0; for (const v of st.vis) if (!v) n++; return Math.sqrt(1 / (1 + 0.05 * st.long)) / Math.sqrt(1 - G.inertieVis * n) - 1; };
Q.pesant = (st, cage) => { if (!st.debout) return 0; let s = 0; const bas = -PI / 2 - st.beta + cage; /* le bas vu depuis la cage */ for (let i = 0; i < G.vis; i++) if (!st.vis[i]) s += Math.cos(Q.angleVis(i) + PI - bas); return st.A > 0.2 ? G.mu * J1(st.A) / st.A * s : 0; };
Q.angleVis = (i) => (i + 0.5) * T / G.vis;
Q.marche = (st) => { const a = Q.fixe(st); return { instant: 86400 * (a + Q.pesant(st, st.cage)), tour: 86400 * (a + (st.arretee ? Q.pesant(st, st.cage) : 0)) }; };
/* un pas de dt secondes de montre (dt réel × ralenti) ; petits pas : à appeler avec dt ≤ 1/60 */
Q.pas = (st, dt) => { const f = G.f0 * (1 + Q.fixe(st) + Q.pesant(st, st.cage));
  const but = st.reserve > 0.001 ? (250 + 30 * Math.min(1, st.reserve * 1.5)) * D2R : 0; st.A += (but - st.A) * Math.min(1, dt * (but ? 1.2 : 0.5)); if (but && st.A < G.levee * 1.3) st.A = G.levee * 1.3;
  const marche = st.A > G.levee * 1.05; if (marche) { st.phase += T * f * dt; st.montre += dt * f / G.f0; st.reserve = Math.max(0, st.reserve - dt / (G.reserveH * 3600)); }
  st.vrai += dt; const b = Q.battement(st.phase, Math.max(st.A, G.levee * 1.05)), d = marche ? b.psi - st.psi : 0; if (!marche) { b.psi = st.psi; }
  const tic = b.K !== st.K; st.K = b.K; if (marche) st.psi = b.psi; if (!st.arretee) st.cage -= d / (G.zFixe / G.pEch); st.ech = b; if (!marche) st.ech.th = st.A * Math.sin(st.phase); return tic; };
/* tous les angles, depuis la cage et l'échappement : rien d'autre n'est libre */
Q.angles = (st) => { const cage = st.cage, fixe = cage + st.psi / 10, moy = -cage * G.pCage / G.zMoy, centre = -moy * G.pMoy / G.zCentre, bar = -centre * G.pCentre / G.zBar; return { cage, fixe, echRel: -st.psi, ech: cage - st.psi, moy, centre, bar }; };
/* le ressort : spires serrées au centre (part remontée w) et contre le tambour (le reste) ; points en (x, y) */
Q.ressort = (w, n) => { const ra = 17, rb = 92, t = 3.1, L = 3900; w = borne(w, 0.02, 0.98);
  const r1 = Math.sqrt(ra * ra + w * L * t / PI), r2 = Math.max(r1 + 1.5, Math.sqrt(Math.max(0, rb * rb - (1 - w) * L * t / PI))), f1 = T * (r1 - ra) / t, ft = T * 0.85, f2 = T * Math.max(0.05, (rb - r2) / t), tot = f1 + ft + f2, pts = [];
  for (let i = 0; i <= n; i++) { const f = tot * i / n; let r; if (f < f1) r = ra + t * f / T; else if (f < f1 + ft) { const q = (f - f1) / ft, s = q * q * (3 - 2 * q); r = r1 + (r2 - r1) * s; } else r = r2 + (rb - r2) * (f - f1 - ft) / f2; pts.push([r * Math.cos(f), r * Math.sin(f)]); }
  return pts; };
/* le spiral : 11 tours, bout intérieur sur la virole (tourne avec le balancier), bout extérieur au piton (fixe) ; il respire */
/* où étaient les spires une image plus tôt : au même angle, à un autre rayon. La lame glisse le long du spiral, mais l'œil ne voit que des spires qui s'ouvrent et se ferment. */
/* le spiral sans tout retailler : au premier passage chaque sommet retient sa place le long de la lame et son écart ; ensuite seule la ligne est recalculée. Rend { B, A } : les sommets, et leur place d'avant */
Q.souple = (B, th0) => { const n = 420, f = new Float32Array(B), h = new Int16Array(B), k = f.length / 8, ix = new Uint16Array(k), a = new Float32Array(k), b = new Float32Array(k), nt = new Float32Array(k * 4), A = new Float32Array(k * 3), X = new Float32Array(n + 1), Y = new Float32Array(n + 1), tx = new Float32Array(n + 1), ty = new Float32Array(n + 1), g = new Float32Array(n + 1), Phi = 10 * T, r0 = 8.5, dr = 32.5;
  const ligne = (th, av) => { const q = th / (Phi - th), q2 = av / (Phi - av); for (let i = 0; i <= n; i++) { const s = i / n, r = r0 + dr * (s + 0.55 * q * Math.sin(PI * s)), w = -s * Phi + th * (1 - s), s2 = borne((av - w) / (Phi + av), 0, 1); X[i] = r * Math.cos(w); Y[i] = r * Math.sin(w); g[i] = av === th ? 1 : (r0 + dr * (s2 + 0.55 * q2 * Math.sin(PI * s2))) / r; }
    for (let i = 0; i <= n; i++) { const p = i > 0 ? i - 1 : 0, z = i < n ? i + 1 : n, dx = X[z] - X[p], dy = Y[z] - Y[p], d = 1 / Math.sqrt(dx * dx + dy * dy); tx[i] = dx * d; ty[i] = dy * d; } };
  ligne(th0, th0); for (let v = 0; v < k; v++) { const x = f[v * 8], y = f[v * 8 + 1]; let m = 1e9, j = 0; for (let i = 0; i <= n; i++) { const d = (x - X[i]) ** 2 + (y - Y[i]) ** 2; if (d < m) { m = d; j = i; } } ix[v] = j; const c = tx[j], s = ty[j]; a[v] = (x - X[j]) * c + (y - Y[j]) * s; b[v] = (y - Y[j]) * c - (x - X[j]) * s; for (let u = 0; u < 2; u++) { const p = h[v * 16 + 6 + u * 4], q = h[v * 16 + 7 + u * 4]; nt[v * 4 + u * 2] = p * c + q * s; nt[v * 4 + u * 2 + 1] = q * c - p * s; } A[v * 3 + 2] = f[v * 8 + 2]; }
  return { B, A, plier(th, av) { ligne(th, av); for (let v = 0; v < k; v++) { const j = ix[v], c = tx[j], s = ty[j], x = X[j] + a[v] * c - b[v] * s, y = Y[j] + a[v] * s + b[v] * c, o = v * 16 + 6, q = v * 4; f[v * 8] = x; f[v * 8 + 1] = y; h[o] = nt[q] * c - nt[q + 1] * s; h[o + 1] = nt[q] * s + nt[q + 1] * c; h[o + 4] = nt[q + 2] * c - nt[q + 3] * s; h[o + 5] = nt[q + 2] * s + nt[q + 3] * c; A[v * 3] = x * g[j]; A[v * 3 + 1] = y * g[j]; } return this; } }; };
Q.spiral = (th, n) => { const N = 10, Phi = N * T, r0 = 8.5, r1 = 41, k = th / (Phi - th), pts = []; for (let i = 0; i <= n; i++) { const s = i / n, r = r0 + (r1 - r0) * s + (r1 - r0) * 0.55 * k * Math.sin(PI * s), a = -s * Phi + th * (1 - s); pts.push([r * Math.cos(a), r * Math.sin(a)]); } return pts; };

const TB = RO.tourbillon = { calcul: Q };

/* ================= 3. la scène ================= */
const scene = (st) => { const F = RO.formes, N = F.FINIS, s = P.scene();
  const mat = (M, n, f) => { M.mat = F.mat(n); M.fini = N[f || 'trait']; };
  const cer = (x, y, r, k, sens) => F.cercle(r, k || 48, x, y, sens);
  const cyl = (M, x, y, r, z0, z1, fin, c) => { c = c === undefined ? Math.min(r * 0.18, (z1 - z0) * 0.25) : c; F.revolution(M, [[0, z1, 0], [r - c, z1, 0.3], [r, z1 - c, 1], [r, z0 + c, 0.4], [r - c, z0, 0], [0, z0, 0]], fin > 1 ? 48 : fin ? 24 : 12, { x, y }); };
  const anneau = (M, x, y, ri, re, z0, z1, fin) => { const c = Math.min((re - ri) * 0.25, (z1 - z0) * 0.35); F.revolution(M, [[ri, z0, 0], [ri, z1 - c, 0.5], [ri + c, z1, 1], [re - c, z1, 0.3], [re, z1 - c, 1], [re, z0 + c, 0.5], [re - c, z0, 0], [ri, z0, 0]], fin > 1 ? 128 : fin ? 72 : 32, { x, y }); };
  /* vis d'acier poli à tête fendue */
  const tete = (M, x, y, z, r, a, fin, m) => { mat(M, m || 'acier', 'rond'); F.revolution(M, [[r * 0.9, z + r * 0.45, 0.5], [r, z + r * 0.3, 1], [r, z, 0]], fin > 1 ? 36 : 14, { x, y }); const w = r * 0.14, q = r * 0.9, a0 = Math.asin(w / q), A = [], B = []; for (let i = 0; i <= 12; i++) { const e = a0 + (PI - 2 * a0) * i / 12; A.push([x + Math.cos(e + a) * q, y + Math.sin(e + a) * q]); B.push([x - Math.cos(e + a) * q, y - Math.sin(e + a) * q]); } M.fini = N.poli; F.face(M, [A], z + r * 0.45, 1); F.face(M, [B], z + r * 0.45, 1); mat(M, 'encre', 'mat'); const c = Math.cos(a), sn = Math.sin(a), L = q * 0.98, p = (u, v) => [x + u * c - v * sn, y + u * sn + v * c]; F.face(M, [[p(-L, -w), p(L, -w), p(L, w), p(-L, w)]], z + r * 0.16, 1); };
  const capsule = (x, y, a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = borne(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - (typeof w === 'number' ? w : w[0] + (w[1] - w[0]) * t); };
  const unir = (a, b, k) => { const h = borne(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h); };
  const decoupe = (M, f, boite, z0, z1, c, fin, fini) => { const C = F.contours(f, boite, (boite[2] - boite[0]) / (fin > 1 ? 330 : fin ? 130 : 70)); if (!C.length) return; const L = C.map((l, i) => { const a = F.aire(l); return (i === 0) === (a > 0) ? l : l.slice().reverse(); }); if (fini) M.fini = N[fini]; F.plaque(M, L, z0, z1, c, fin > 1 ? c * 0.6 : 0); };

  /* ---- ce qui ne bouge pas ---- */
  const BX = 85, BY = 20, RB = 296;
  s.ajoute('platine', (M, fin) => { mat(M, 'encre', 'perle'); F.revolution(M, [[0, -82, 0], [60, -82.3, 0], [120, -83.4, 0], [190, -86, 0], [240, -88.5, 0], [RB - 8, -92, 0]], fin > 1 ? 180 : 90, { x: BX, y: BY, vif: 0.5 }); }, { fixe: true });
  s.ajoute('boitier', (M, fin) => { mat(M, 'acier', 'poli'); F.revolution(M, [[RB - 12, -84, 0], [RB - 8, -46, 0.6], [RB - 2, -36, 0.8], [RB + 10, -34, 0.4], [RB + 20, -42, 0.2], [RB + 26, -60, 0], [RB + 24, -104, 0.3], [RB - 12, -104, 0]].reverse(), fin > 1 ? 200 : 96, { x: BX, y: BY, vif: 0.5 }); }, { fixe: true });
  s.ajoute('collerette', (M, fin) => { mat(M, 'acier', 'poli'); anneau(M, 0, 0, 112, 123, -84, -70, fin); mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 108, 112, -84, -76, fin); for (let i = 0; i < 6; i++) { const a = T * i / 6 + 0.35; tete(M, 117.5 * Math.cos(a), 117.5 * Math.sin(a), -70, 4, a * 3, fin); } }, { fixe: true });
  s.ajoute('roue-fixe', (M, fin) => { mat(M, 'laiton', 'rond'); F.roue(M, { dents: G.zFixe, module: G.mFixe, ep: 4, rayons: 4, alesage: 9, collet: false }, fin); }, { fixe: true });
  s.ajoute('canon-fixe', (M, fin) => { mat(M, 'acier', 'rond'); anneau(M, 0, 0, 7.5, 12, -48, 4, fin); }, { fixe: true });
  /* les ponts : la platine dépasse sous eux, perlée */
  const pont = (id, pts, liens, z, rubis, vis) => s.ajoute(id, (M, fin) => { mat(M, 'argent', 'perle'); const f = (x, y) => { let d = 1e9; for (const [a, b] of liens) d = unir(d, capsule(x, y, pts[a], pts[b], [pts[a][2], pts[b][2]]), 14); for (const p of pts) d = unir(d, Math.hypot(x - p[0], y - p[1]) - p[2], 14); return d; }; let bx = [1e9, 1e9, -1e9, -1e9]; for (const p of pts) bx = [Math.min(bx[0], p[0] - p[2] - 20), Math.min(bx[1], p[1] - p[2] - 20), Math.max(bx[2], p[0] + p[2] + 20), Math.max(bx[3], p[1] + p[2] + 20)];
    decoupe(M, f, bx, z - 8, z, 3, fin); for (const [x, y, r] of rubis) { mat(M, 'acier', 'poli'); anneau(M, x, y, r * 1.75, r * 2.25, z - 1, z + 2.2, fin); F.rubis(M, x, y, z + 0.5, r, fin); } for (const [x, y, r] of vis) tete(M, x, y, z, r, x * 0.1, fin); for (const [x, y] of vis) cyl(M, x, y, 9, -84, z - 8, fin); }, { fixe: true });
  pont('pont-moyenne', [[104, -38, 22], [172, -100, 30], [160, -168, 24], [252, -92, 30]], [[0, 1], [1, 2], [1, 3]], -34, [[104, -38, 8], [186, -124, 9]], [[158, -160, 9], [248, -92, 9]]);
  pont('pont-barillet', [[180, 26, 20], [215, 138, 24], [290, 90, 26], [130, 214, 22]], [[0, 1], [1, 2], [1, 3]], -30, [[180, 26, 8]], [[290, 90, 9], [134, 210, 9]]);
  pont('pont-bas', [[-150, -120, 30], [-80, -188, 24], [40, -208, 30]], [[0, 1], [1, 2]], -52, [[-80, -186, 7]], [[-146, -118, 8], [36, -206, 8]]);

  /* ---- le rouage qui mène la cage ---- */
  const roue = (id, z, m, ep, o, matiere) => s.ajoute(id, (M, fin) => { mat(M, matiere || 'or', 'rond'); F.roue(M, Object.assign({ dents: z, module: m, ep, rayons: 4, alesage: 4 }, o), fin); });
  const pignon = (id, z, m, ep, z0, z1) => s.ajoute(id, (M, fin) => { mat(M, 'acier', 'rond'); F.pignon(M, { dents: z, module: m, ep }, fin); cyl(M, 0, 0, Math.min(5, m * z / 4), z0, z1, fin); });
  pignon('pignon-cage', G.pCage, G.mCage, 10, -18, 24);
  roue('moyenne', G.zMoy, G.mCage, 6, { rayons: 4, moyeu: 22 }); s.ajoute('moyenne-moyeu', (M, fin) => { mat(M, 'acier', 'poli'); cyl(M, 0, 0, 16, 0, 9, fin); tete(M, 0, 0, 9, 8, 0.6, fin); });
  pignon('pignon-moyenne', G.pMoy, G.mMoy, 9, -14, 20);
  roue('centre', G.zCentre, G.mMoy, 6, { rayons: 5 }, 'laiton');
  pignon('pignon-centre', G.pCentre, G.mBar, 9, -14, 20);
  roue('barillet-denture', G.zBar, G.mBar, 7, { rayons: 0, alesage: 98, collet: false }, 'laiton');
  s.ajoute('barillet-tambour', (M, fin) => { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 93, 98, -6, 12, fin); anneau(M, 0, 0, 0.1, 98, -9, -5, fin); for (let i = 0; i < 3; i++) { const a = T * i / 3; tete(M, 95.5 * Math.cos(a), 95.5 * Math.sin(a), 12, 2.6, a, fin); } });
  s.ajoute('ressort', (M) => { mat(M, 'acier-bleui', 'trait'); const L = Q.ressort(st.reserve, 620); F.lame(M, L, 1.5, 11); });
  s.ajoute('arbre-barillet', (M, fin) => { mat(M, 'acier', 'rond'); cyl(M, 0, 0, 17, -6, 14, fin); mat(M, 'acier', 'rond'); const C = F.xy(F.scie(30, 40, 6, fin, 'rochet')); F.plaque(M, [C], 14, 19, 1, 0); tete(M, 0, 0, 19, 12, 0.3, fin); });
  s.ajoute('cliquet', (M, fin) => { mat(M, 'acier', 'trait'); const f = (x, y) => Math.min(capsule(x, y, [0, 0], [-34, -6], [9, 2.5]), Math.hypot(x, y) - 11); decoupe(M, f, [-46, -20, 16, 16], -3, 3, 1.2, fin); tete(M, 0, 0, 3, 6, 1.1, fin); }, { fixe: true });

  /* ---- la cage (repère : axe de la cage ; l'échappement vers +x) ---- */
  const Rc = G.cage, PIL = [70, 200, 318].map((a) => [96 * Math.cos(a * D2R), 96 * Math.sin(a * D2R), a * D2R]);
  s.ajoute('cage-haut', (M, fin) => { mat(M, 'acier', 'trait'); const f = (x, y) => { const r = Math.hypot(x, y); let d = Math.abs(r - 97) - 6.5; const bras = Math.min(capsule(x, y, [0, 0], [PIL[0][0], PIL[0][1]], [12, 7]), capsule(x, y, [0, 0], [PIL[1][0], PIL[1][1]], [12, 7]), capsule(x, y, [0, 0], [PIL[2][0], PIL[2][1]], [7, 4.5])); d = unir(d, unir(bras, r - 18, 10), 8);
      d = unir(d, Math.min(capsule(x, y, [G.dEch, 0], [95, 0], [6.5, 5]), Math.hypot(x - G.dEch, y) - 10), 6); for (const p of PIL) d = unir(d, Math.hypot(x - p[0], y - p[1]) - 12, 9); return d; };
    decoupe(M, f, [-112, -112, 112, 112], 34, 43, 3.4, fin); mat(M, 'acier', 'poli'); anneau(M, 0, 0, 12.5, 16.5, 42, 46, fin); F.rubis(M, 0, 0, 43.5, 7.2, fin); F.rubis(M, G.dEch, 0, 43.2, 3.6, fin);
    for (const p of PIL) tete(M, p[0], p[1], 43, 8, p[2] + 0.7, fin);
    /* le piton du spiral : une potence qui descend du pont */ mat(M, 'acier', 'trait'); decoupe(M, (x, y) => capsule(x, y, [41, 0], [52, 34], [3, 3]), [34, -8, 60, 42], 28, 32, 0.8, fin); cyl(M, 52, 34, 3, 28, 36, fin); cyl(M, 41, 0, 2.6, 20, 32, fin); tete(M, 52, 34, 36, 3.6, 0.2, fin); }, { cage: true });
  s.ajoute('cage-bas', (M, fin) => { mat(M, 'acier', 'trait'); const f = (x, y) => { const r = Math.hypot(x, y); let d = Math.abs(r - 97) - 5; for (const p of PIL) d = unir(d, unir(capsule(x, y, [0, 0], [p[0], p[1]], [9, 5.5]), Math.hypot(x - p[0], y - p[1]) - 10, 7), 7); d = unir(d, Math.min(r - 14, capsule(x, y, [0, 0], [95, 0], [7, 5]), Math.hypot(x - G.dEch, y) - 10), 7); return d; };
    decoupe(M, f, [-112, -112, 112, 112], -52, -44, 2, fin);
    /* le pont d'ancre */ mat(M, 'acier', 'trait'); cyl(M, G.D, 0, 2, -44, 12, fin); F.rubis(M, G.dEch, 0, -44, 3, fin); mat(M, 'acier', 'rond'); cyl(M, 0, 0, 6, -44, -36, fin); }, { cage: true });
  /* les trois piliers, à part : de près ils partent avec le pont du haut */
  s.ajoute('piliers', (M, fin) => { for (const p of PIL) { mat(M, 'argent', 'satin'); F.revolution(M, [[0, 34, 0], [8, 34, 0], [8, 30, 1], [5, 27, -0.6], [6.4, -5, 0.3], [5, -37, -0.6], [8, -40, 1], [8, -44, 0], [0, -44, 0]], fin > 1 ? 36 : 16, { x: p[0], y: p[1] }); mat(M, 'laiton', 'rond'); anneau(M, p[0], p[1], 5.8, 7.4, -7, -3, fin); } }, { cage: true });
  /* ---- l'échappement ---- */
  s.ajoute('pignon-ech', (M, fin) => { mat(M, 'acier', 'rond'); F.pignon(M, { dents: G.pEch, module: G.mFixe, ep: 7 }, fin); }, {});
  s.ajoute('roue-ech', (M, fin) => { mat(M, 'acier', 'trait'); const trous = []; for (let k = 0; k < 4; k++) trous.push(F.fenetre(6.5, G.R - 10.5, T * k / 4, T * (k + 1) / 4, 3.4, 2.6, fin)); F.plaque(M, [Q.rouEch(), ...trous], -2.2, 1.8, fin ? 0.5 : 0, 0); mat(M, 'acier', 'rond'); anneau(M, 0, 0, 2.5, 6, 1, 3.4, fin); cyl(M, 0, 0, 2.6, -46, 40, fin); });
  const pierres = [Q.pierre(true), Q.pierre(false)];
  s.ajoute('ancre', (M, fin) => { const L = G.D - G.rp; mat(M, 'acier', 'trait');
    const bouts = pierres.map((p) => { const c = p.contour; let x = 0, y = 0; for (const q of p.locus) { x += q[0]; y += q[1]; } x /= p.locus.length; y /= p.locus.length; return [x + p.o[0] * 9, y + p.o[1] * 9]; });
    const f = (x, y) => { let d = unir(Math.hypot(x, y) - 4.6, Math.min(capsule(x, y, [0, 0], [-2.5, 9], [2.8, 2.4]), capsule(x, y, [-2.5, 9], bouts[0], [2.4, 2.6]), capsule(x, y, [0, 0], [-2.5, -9], [2.8, 2.4]), capsule(x, y, [-2.5, -9], bouts[1], [2.4, 2.6])), 2); d = unir(d, capsule(x, y, [0, 0], [-L + 6, 0], [3.6, 2.2]), 3); d = Math.min(d, capsule(x, y, [-L + 7, 0], [-L - 1.6, 4.2], [2.4, 1.3]), capsule(x, y, [-L + 7, 0], [-L - 1.6, -4.2], [2.4, 1.3])); return Math.max(d, -capsule(x, y, [-L, 0], [-L - 8, 0], 1.7)); };
    decoupe(M, f, [-L - 8, -26, 18, 26], 3.6, 6.6, 0.8, fin); mat(M, 'acier', 'rond'); cyl(M, 0, 0, 3, 6.6, 7.8, fin); tete(M, 0, 0, 7.8, 2, 0.5, fin);
    mat(M, 'rubis', 'poli'); for (const p of pierres) { F.plaque(M, [p.contour], -3, 7.2, fin ? 1.1 : 0, 0); let x = 0, y = 0; const Qt = F.retrait(p.contour, 1.1); for (const q of Qt) { x += q[0]; y += q[1]; } F.facettes(M, Qt, x / Qt.length, y / Qt.length, 7.2, 2.4); } });
  s.ajoute('plateau', (M, fin) => { mat(M, 'acier', 'rond'); cyl(M, 0, 0, 2.4, -36, 46, fin); anneau(M, 0, 0, 2.2, 4.4, 8, 10.5, fin); mat(M, 'acier', 'trait'); decoupe(M, (x, y) => capsule(x, y, [0, 0], [G.rp, 0], [2.8, 1.5]), [-8, -8, 12, 8], 8, 10, 0.5, fin); mat(M, 'rubis', 'poli'); cyl(M, G.rp, 0, 1.45, 2, 9.5, fin); });
  s.ajoute('virole', (M, fin) => { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 2.2, 8.6, 20.5, 23.5, fin); });
  s.ajoute('balancier', (M, fin) => { mat(M, 'or', 'rond'); anneau(M, 0, 0, 57, 66, 10, 17, fin); mat(M, 'or', 'trait'); decoupe(M, (x, y) => Math.min(capsule(x, y, [-59, 0], [59, 0], 3.2), Math.hypot(x, y) - 7.5, capsule(x, y, [0, 0], [0, 58], [3, 2.2]), capsule(x, y, [0, 0], [0, -58], [3, 2.2])), [-64, -64, 64, 64], 11, 15, 0.9, fin); });
  for (let i = 0; i < G.vis; i++) { const a = Q.angleVis(i); s.ajoute('vis-' + i, (M, fin) => { mat(M, 'or', 'rond'); anneau(M, 0, 0, 2, 7.6, 17, 19, fin); mat(M, 'acier', 'rond'); cyl(M, 0, 0, 5.8, 19, 25, fin, 0.8); tete(M, 0, 0, 25, 5.2, a * 2.3, fin); }, { vis: i }); }
  s.ajoute('trou-vis', (M, fin) => { mat(M, 'encre', 'mat'); cyl(M, 0, 0, 3, 16.6, 17.4, fin, 0); mat(M, 'rubis', 'poli'); anneau(M, 0, 0, 8.4, 9.8, 16.8, 17.8, fin); });
  s.ajoute('spiral', (M) => { mat(M, 'acier-bleui', 'poli'); const L = Q.spiral(st.ech.th, 420); F.lame(M, L, 0.9, 2.4); mat(M, 'email-nuit', 'poli'); F.tube(M, L.filter((q, i) => i % 2 === 0).map((q) => [q[0], q[1], 1.3]), 0.62, 5); }, { cage: false });
  s.ajoute('raquette', (M, fin) => { mat(M, 'laiton', 'trait'); decoupe(M, (x, y) => Math.min(capsule(x, y, [0, 0], [42, 0], [2.6, 1.6]), Math.abs(Math.hypot(x, y) - 13) - 2.6), [-20, -20, 46, 20], 26, 28.4, 0.6, fin); mat(M, 'acier', 'poli'); for (const r of [39, 43]) cyl(M, r, 0, 0.9, 19, 27, fin); });
  /* ---- la couronne et la réserve de marche ---- */
  s.ajoute('couronne', (M, fin) => { mat(M, 'or', 'rond'); const K = [], n = fin ? 144 : 48; for (let i = 0; i < n; i++) { const a = T * i / n, r = 30 - (i % 6 < 3 ? 0 : 3); K.push([r * Math.cos(a), r * Math.sin(a)]); } F.plaque(M, [K], 12, 38, fin ? 2.5 : 0, fin ? 2.5 : 0); cyl(M, 0, 0, 13, -10, 12, fin); F.rubis(M, 0, 0, 38, 7, fin); });
  s.ajoute('reserve-cadran', (M, fin) => { const A = [], n = 40; for (let i = 0; i <= n; i++) { const a = (160 - 140 * i / n) * D2R; A.push([56 * Math.cos(a), 56 * Math.sin(a)]); } for (let i = n; i >= 0; i--) { const a = (160 - 140 * i / n) * D2R; A.push([36 * Math.cos(a), 36 * Math.sin(a)]); } A.reverse(); if (F.aire(A) < 0) A.reverse(); mat(M, 'email-blanc', 'poli'); F.plaque(M, [A], -2, 1, fin ? 0.8 : 0, 0); mat(M, 'encre', 'mat'); for (let i = 0; i <= 8; i++) { const a = (160 - 140 * i / 8) * D2R, c = Math.cos(a), sn = Math.sin(a), w = i % 4 ? 0.7 : 1.5, q = (r, d) => [r * c - d * sn, r * sn + d * c]; F.face(M, [[q(i % 4 ? 46 : 41, -w), q(54, -w), q(54, w), q(i % 4 ? 46 : 41, w)]], 1.15, 1); } }, { fixe: true });
  s.ajoute('reserve-aiguille', (M, fin) => { mat(M, 'acier-bleui', 'poli'); decoupe(M, (x, y) => Math.min(capsule(x, y, [0, 0], [52, 0], [3.4, 0.7]), Math.hypot(x, y) - 7), [-12, -12, 56, 12], 4, 6, 0.6, fin); tete(M, 0, 0, 6, 4, 0.4, fin, 'laiton'); });
  return s; };

/* les centres fixes du rouage */
const C3 = [104, -38], C2 = [180, 26], CB = [215, 138], CR = [-78, 194], AC = -38 * D2R, COUR = [85 + 334 * Math.cos(AC), 20 + 334 * Math.sin(AC)];
/* calage des dentures : une dent tombe toujours dans un creux (angle de la roue menée quand les deux autres sont à 0) */
const calage = (xa, ya, za, pa, xb, yb, zb) => { const beta = Math.atan2(-(xb - xa), yb - ya), ft = modu((beta - pa) / (T / za), 1); return beta + PI - (0.5 - ft) * (T / zb); };
const CAL = { cagePignon: 0 };
CAL.moy = calage(0, 0, G.pCage, 0, C3[0], C3[1], G.zMoy);
CAL.centre = calage(C3[0], C3[1], G.pMoy, 0, C2[0], C2[1], G.zCentre);
CAL.bar = calage(C2[0], C2[1], G.pCentre, 0, CB[0], CB[1], G.zBar);
CAL.ech = calage(0, 0, G.zFixe, 0, G.dEch, 0, G.pEch);
TB.calage = CAL; TB.centres = { C3, C2, CB };

/* met chaque pièce à sa place d'après l'état */
const placer = (s, st, V) => { const a = Q.angles(st), p = s.parId, ec = V.ec, R = P.rz, M = P.mul, b = st.ech, cage = R(a.cage), th = b.th;
  const Z = (id, m, couche) => { p[id].m = couche && ec ? M(tr(0, 0, couche * ec * 90), m) : m; }, en = (x, y, z) => tr(x, y, z);
  Z('platine', tr(0, 0, 0), -1.3); Z('boitier', tr(0, 0, 0), -1.1); Z('collerette', tr(0, 0, 0), -0.8); Z('pont-moyenne', tr(0, 0, 0), 0.9); Z('pont-barillet', tr(0, 0, 0), 0.9); Z('pont-bas', tr(0, 0, 0), 0.5);
  Z('roue-fixe', M(en(0, 0, -30), R(a.fixe)), 0.2); Z('canon-fixe', tr(0, 0, 0), 0.2);
  Z('pignon-cage', M(en(0, 0, -62), cage), -0.25); Z('moyenne', M(en(C3[0], C3[1], -62), R(CAL.moy + a.moy)), -0.25); Z('moyenne-moyeu', M(en(C3[0], C3[1], -59), R(a.moy)), -0.25);
  Z('pignon-moyenne', M(en(C3[0], C3[1], -74), R(a.moy)), -0.5); Z('centre', M(en(C2[0], C2[1], -74), R(CAL.centre + a.centre)), -0.5); Z('pignon-centre', M(en(C2[0], C2[1], -50), R(a.centre)), 0.2);
  Z('barillet-denture', M(en(CB[0], CB[1], -50), R(CAL.bar + a.bar)), 0.2); Z('barillet-tambour', M(en(CB[0], CB[1], -50), R(a.bar)), 0); Z('ressort', M(en(CB[0], CB[1], -46), R(a.bar)), 0.55); Z('arbre-barillet', M(en(CB[0], CB[1], -46), R(-V.remonte)), 1.5);
  Z('cliquet', M(en(CB[0] + 62, CB[1] + 16, -30), R(0.06 + 0.12 * Math.max(0, Math.sin(V.remonte * 30)))), 1.6);
  Z('cage-bas', cage, 0.6); Z('cage-haut', cage, 3.1); Z('piliers', cage, 0.6);
  const ech = M(cage, en(G.dEch, 0, 0));
  Z('pignon-ech', M(ech, en(0, 0, -30), R(CAL.ech - st.psi)), 0.2); Z('roue-ech', M(ech, R(a.echRel)), 1.05); Z('ancre', M(cage, en(G.D, 0, 0), R(b.f)), 1.55);
  Z('plateau', M(cage, R(th)), 1.9); Z('virole', M(cage, R(th)), 2.45); Z('balancier', M(cage, R(th)), 2.25);
  let trou = null; for (let i = 0; i < G.vis; i++) { const q = p['vis-' + i], an = Q.angleVis(i), m = M(cage, R(th + an), en(61.5, 0, 0)); Z('vis-' + i, m, 2.25); q.vu = st.vis[i] || V.otee[i] > 0.001; if (!st.vis[i]) { trou = m; q.m = M(tr(0, 0, 90 * (1 - V.otee[i])), q.m); q.vu = V.otee[i] > 0.02; } }
  p['trou-vis'].vu = !!trou; if (trou) Z('trou-vis', trou, 2.25);
  /* de près, on écarte ce qui cache l'échappement : pont du haut, balancier et spiral */
  const pres = V.vue === 'ech'; for (const id of ['cage-haut', 'piliers', 'balancier', 'spiral', 'raquette', 'virole']) p[id].vu = !pres; if (pres) { for (let i = 0; i < G.vis; i++) p['vis-' + i].vu = false; p['trou-vis'].vu = false; }
  Z('spiral', M(cage, en(0, 0, 22)), 2.65); Z('raquette', M(cage, R(58 * D2R - st.long * 0.6)), 2.85);
  Z('couronne', M(en(COUR[0], COUR[1], -68), [-Math.sin(AC), 0, Math.cos(AC), 0, Math.cos(AC), 0, Math.sin(AC), 0, 0, 1, 0, 0], R(V.remonte * 3)), 0);
  Z('reserve-cadran', en(CR[0], CR[1], -80), -0.6); Z('reserve-aiguille', M(en(CR[0], CR[1], -80), R((160 - 140 * st.reserve) * D2R)), -0.4);
  P.placer(s, [-110 - 130 * ec, 60 + 330 * ec, 340]); };

/* ================= la vue ================= */
const V = TB.vue = { st: null, s: null, ui: null, ralenti: 0, vue: 'cage', ec: 0, ecVers: 0, remonte: 0, otee: new Array(G.vis).fill(0), az: -0.16, el: -0.56, cam: { studio: { c: [0, 0, 0], e: 200 } }, c: null, forme: {} };
TB.creer = () => { V.st = V.st || Q.creer(); V.s = scene(V.st); };
TB.preparer = () => { if (!V.s) TB.creer(); P.poser(V.s); V.forme = {}; return V.s; };
TB.pas = (dt) => { const st = V.st; if (!st) return; const k = Math.pow(1 / 200, V.ralenti), q = dt * k; const n = Math.max(1, Math.ceil(q / (1 / 120))); let tic = false; for (let i = 0; i < n; i++) tic = Q.pas(st, q / n) || tic;
  if (tic && RO.dire) RO.dire('son', { genre: st.K % 2 ? 'tac' : 'tic', force: 0.25, hauteur: 1.7 });
  V.ec += (V.ecVers - V.ec) * Math.min(1, dt * 2.5); if (V.ec < 0.001 && !V.ecVers) V.ec = 0;
  for (let i = 0; i < G.vis; i++) V.otee[i] = borne(V.otee[i] + (st.vis[i] ? -dt * 2 : dt * 2), 0, 1) * (st.vis[i] ? 0 : 1) || (st.vis[i] ? 0 : 0.01); };
/* ce qui doit tenir à l'écran : le tour du boîtier et la couronne ; éclaté : aussi le haut de la cage et les ponts envolés */
const tour3 = (x, y, z, r) => Array.from({ length: 12 }, (_, i) => [x + r * Math.cos(T * i / 12), y + r * Math.sin(T * i / 12), z]);
const POINTS = [...tour3(85, 20, -36, 322), ...tour3(85, 20, -104, 322), ...tour3(COUR[0], COUR[1], -68, 36)];
const ECLATES = [...tour3(85, 20, -137, 322), ...tour3(85, 20, -203, 322), ...tour3(COUR[0], COUR[1], -68, 36), ...tour3(0, 0, 322, 108), ...tour3(215, 138, 108, 92)];
let bas = 62, voir = 0;
const cadre = () => { if (V.ui && !(voir++ % 15)) bas = V.ui.hauteur(); const a = Q.angles(V.st), c = Math.cos(a.cage), sn = Math.sin(a.cage), st = V.st, asp = (RO.lp || 1280) / (RO.hp || 800), t = Math.tan(0.21);
  const dist = (demiH, demiL) => Math.max(demiH / t, demiL / t / asp);
  if (V.vue === 'ech') { const x = 45, y = 0, z = 6 + 1.4 * V.ec * 40; return { vise: [x * c - y * sn, x * sn + y * c, z], d: dist(34, 52), az: -0.03, el: -0.12, roulis: -a.cage + (st.debout ? st.beta : 0), R: 70 }; }
  if (V.vue === 'tout') { const o = { az: st.debout ? 0 : -0.1 - 0.5 * V.ec, el: st.debout ? 0 : -0.35 - 0.35 * V.ec, roulis: st.debout ? st.beta : 0, R: 330 }; return Object.assign(o, P.cadrer(V.ecVers ? ECLATES : POINTS, o, 8, bas, 20)); }
  if (st.debout) return { vise: [8, 0, 0], d: dist(138, 150), az: 0, el: 0, roulis: st.beta, R: 150 };
  const o = { vise: [16, -4, -4], d: dist(112, 140), az: V.az - 0.3 * V.ec, el: V.el - 0.45 * V.ec, roulis: 0, R: 150 + 100 * V.ec };
  if (V.ec > 0.001) { const c = P.cadrer(ECLATES, o, 8, bas, 60), k = V.ec; o.vise = o.vise.map((q, i) => q + (c.vise[i] - q) * k); o.d += (c.d - o.d) * k; } return o; };
TB.camera = (instant) => { const b = cadre(); let c = V.c; if (!c || instant) c = V.c = { vise: b.vise.slice(), d: b.d, az: b.az, el: b.el, roulis: b.roulis, R: b.R }; else { const k = 0.12; for (let i = 0; i < 3; i++) c.vise[i] += (b.vise[i] - c.vise[i]) * (V.vue === 'ech' ? 0.6 : k); c.d += (b.d - c.d) * k; c.az += (b.az - c.az) * k; c.el += (b.el - c.el) * k; c.roulis += RO.angle(b.roulis - c.roulis) * (V.vue === 'ech' ? 0.6 : 0.35); c.R += (b.R - c.R) * k; }
  const cam = P.camera(V.cam, c); /* sur la cage le flou ne se voyait pas et coûtait deux passes : il ne revient qu'avec la vue éclatée, où les pièces s'écartent du plan net */ cam.ouverture = V.vue === 'ech' ? 0.8 : V.vue === 'tout' ? 0.25 : RO.metal.banc.flouToujours ? 1.15 : 1.15 * borne(V.ec * 2, 0, 1); cam.echelle = c.R * (V.vue === 'cage' ? 1.25 : 0.8); const s = cam.studio; s.c[0] = c.vise[0]; s.c[1] = c.vise[1]; s.c[2] = c.vise[2]; s.e = c.R * 1.15; s.chaud = 0.05; return cam; };
TB.rendre = (o) => { if (!V.st) return; if (!V.s || !V.s.scene || RO.metal.scene !== V.s.scene) TB.preparer(); const st = V.st;
  if (V.vue !== 'ech' && Math.abs(st.ech.th - (V.forme.th === undefined ? 1e9 : V.forme.th)) > 0.004) { const avant = V.forme.th === undefined ? st.ech.th : V.forme.th; const e = V.s.parId.spiral.e; if (!e.vif) P.refaire(V.s, V.s.parId.spiral, false, (B) => (e.souple = Q.souple(B.slice(0), st.ech.th)).A); const q = e.souple.plier(st.ech.th, avant); RO.metal.vivante(e, q.B, null, 0, q.A); V.forme.th = st.ech.th; }
  if (Math.abs(st.reserve - (V.forme.w === undefined ? 1e9 : V.forme.w)) > 0.002) { const g = Math.abs(st.reserve - (V.forme.o === undefined ? 1e9 : V.forme.o)) > 0.05; P.refaire(V.s, V.s.parId.ressort, g); V.forme.w = st.reserve; if (g) V.forme.o = st.reserve; } // la forme commune (ombres) suit de loin
  placer(V.s, st, V); RO.metal.rendre(TB.camera(o && o.capture), Object.assign({ flou: 1, eclat: 0.9, eclate: 0 }, o || {})); ecrire(); };
/* ---- les mots et les boutons ---- */
const signe = (x) => (Math.abs(x) < 0.5 ? 'à l’heure' : (x > 0 ? 'avance de ' : 'retarde de ') + (Math.abs(x) >= 120 ? Math.round(Math.abs(x) / 60) + ' min' : Math.round(Math.abs(x)) + ' s') + ' par jour');
let compte = 0;
const ecrire = () => { const u = V.ui, st = V.st; if (!u || (compte++ % 4 && V.ralenti < 0.5)) return; const m = Q.marche(st), lent = Math.round(Math.pow(200, V.ralenti));
  let t = 'La montre ' + signe(m.instant) + (st.debout && !st.arretee && Math.abs(m.instant - m.tour) > 1 ? '\nSur un tour de cage : ' + signe(m.tour) : '') + '\nRéserve : ' + Math.round(st.reserve * G.reserveH) + ' h' + (st.A <= G.levee * 1.05 ? ' — arrêtée, remonte-la' : '');
  if (lent > 6) t += '\n1/' + lent + ' — ' + Q.temps(st.ech.u); if (st.arretee) t += '\nCage arrêtée : une montre ordinaire.'; u.info.textContent = t; };
const interfacer = () => { const u = V.ui = P.interface('tourbillon'); if (!u) return; const st = () => V.st;
  V.curseur = u.curseur('Ralenti', (v) => { V.ralenti = v; }, 0);
  let avantEch = null; const vues = (nom) => { if (V.vue === 'ech' && avantEch !== null) { V.ralenti = avantEch; V.curseur.entree.value = String(Math.round(avantEch * 1000)); avantEch = null; } V.vue = V.vue === nom ? 'cage' : nom; if (V.vue === 'ech') avantEch = V.ralenti; bE.classList.toggle('ici', V.vue === 'ech'); bT.classList.toggle('ici', V.vue === 'tout'); };
  const bE = u.bouton('L’échappement', () => { vues('ech'); if (V.vue === 'ech' && V.ralenti < 0.4) { V.ralenti = 0.72; V.curseur.entree.value = '720'; } });
  const bT = u.bouton('Remonter', () => { vues('tout'); if (V.vue === 'tout' && RO.mot) RO.mot('Tourne la couronne avec le doigt.'); });
  u.bouton('Éclater', (b) => { V.ecVers = V.ecVers ? 0 : 1; b.classList.toggle('ici', !!V.ecVers); });
  u.bouton('Spiral +', () => { st().long = Math.min(1, st().long + 0.25); }); u.bouton('Spiral −', () => { st().long = Math.max(-1, st().long - 0.25); });
  u.bouton('Ôter une vis', () => { const i = st().vis.indexOf(true); if (st().vis.filter((v) => !v).length < 2 && i >= 0) st().vis[i] = false; });
  const bD = u.bouton('Debout', () => { const s = st(); s.debout = !s.debout; bD.classList.toggle('ici', s.debout); if (s.debout && RO.mot) RO.mot('La pesanteur tire vers le bas. Fais tourner la montre.'); });
  const bA = u.bouton('Arrêter la cage', () => { const s = st(); s.arretee = !s.arretee; bA.classList.toggle('ici', s.arretee); });
  u.bouton('Tout remettre', () => { const s = st(); s.long = 0; s.vis.fill(true); s.arretee = s.debout = false; s.beta = 0; V.ralenti = 0; V.curseur.entree.value = '0'; V.vue = 'cage'; V.ecVers = 0; V.az = -0.16; V.el = -0.56; for (const b of [bE, bT, bD, bA]) b.classList.remove('ici'); }); };
let prise = null;
TB.doigt = (type, x, y, id) => { const st = V.st; if (!st || !V.cam.oeil) return; /* un doigt avant la première image : rien */
  if (type === 'pose') { if (prise) return; const c = V.cam, q = P.ecran(c, COUR[0], COUR[1], -68), d = P.ecran(c, COUR[0] + 34, COUR[1] + 20, -68), r = Math.max(44, Math.hypot(d[0] - q[0], d[1] - q[1]) * 1.4);
    prise = { id, x, y, x0: x, y0: y, quoi: Math.hypot(x - q[0], y - q[1]) < r ? 'couronne' : st.debout ? 'montre' : 'regard' }; return; }
  if (!prise || prise.id !== id) return;
  if (type === 'glisse') { const dx = x - prise.x, dy = y - prise.y;
    if (prise.quoi === 'couronne') { const k = (Math.abs(dy) > Math.abs(dx) ? -dy : dx) / 160; if (k > 0) { const n = Math.floor((V.remonte + k * T) * 30 / T); if (n > Math.floor(V.remonte * 30 / T) && RO.dire) RO.dire('son', { genre: 'clic', force: 0.4, hauteur: 1.2 }); V.remonte += k * T; st.reserve = Math.min(1, st.reserve + k * 5 / G.reserveH); } }
    else if (prise.quoi === 'montre') { const cx = RO.lp / 2, cy = RO.hp / 2, a = Math.atan2(cy - y, x - cx) - Math.atan2(cy - prise.y, prise.x - cx); st.beta += RO.angle(a); }
    else { V.az = borne(V.az - dx / 420, -0.9, 0.7); V.el = borne(V.el + dy / 420, -1.05, 0.2); }
    prise.x = x; prise.y = y; }
  else { if (V.vue === 'cage' && Math.hypot(x - prise.x0, y - prise.y0) < 9) { /* toucher une vis l'ôte ou la remet */ let best = -1, bd = 30; const a = Q.angles(st); for (let i = 0; i < G.vis; i++) { const g = a.cage + st.ech.th + Q.angleVis(i), q = P.ecran(V.cam, 61.5 * Math.cos(g), 61.5 * Math.sin(g), 25), d = Math.hypot(x - q[0], y - q[1]); if (d < bd) { bd = d; best = i; } } if (best >= 0) st.vis[best] = !st.vis[best]; } prise = null; } };

RO.objets.push({ id: 'tourbillon', nom: 'La montre à tourbillon',
  creer: () => { TB.creer(); interfacer(); },
  entrer: () => { if (!V.st) { TB.creer(); interfacer(); } prise = null; V.c = null; TB.preparer(); if (V.ui) V.ui.montrer(true); },
  sortir: () => { if (V.ui) V.ui.montrer(false); },
  pas: (dt) => TB.pas(dt), rendre: () => TB.rendre(), doigt: (t, x, y, id) => TB.doigt(t, x, y, id) });
}

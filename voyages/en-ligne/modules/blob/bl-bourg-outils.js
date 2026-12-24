/* Le Blob · Saint-Flocon : outils de l'accessoiriste. Atlas peint, lettres au pinceau, bâtisseur de volumes. */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {}, T = R.THREE; const K = BL.bourgKit = {};
const PI = Math.PI;
K.hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
K.toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rvb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
K.ton = (c, k) => { const [r, v, b] = rvb(c), f = (x) => Math.max(0, Math.min(255, Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k)))); return '#' + ((1 << 24) | (f(r) << 16) | (f(v) << 8) | f(b)).toString(16).slice(1); };

/* ── matière peinte : aplat, taches, coups de pinceau, grain ── */
K.peinture = (x, X, Y, w, h, c, al, o) => {
  o = o || {}; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = c; x.fillRect(X, Y, w, h);
  const s = o.pas || 1, n = Math.round(w * h / 420 * (o.dense == null ? 1 : o.dense));
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) { const px = X + al() * w, py = Y + al() * h, L = (8 + al() * 26) * s, a = (o.angle == null ? PI / 2 : o.angle) + (al() - .5) * .5; x.strokeStyle = K.ton(c, (al() - .5) * (o.force || .22)); x.globalAlpha = .28 + al() * .3; x.lineWidth = (2 + al() * 7) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
  const g = Math.round(w * h / 60 * (o.grain == null ? 1 : o.grain));
  for (let i = 0; i < g; i++) { x.fillStyle = al() < .5 ? '#000' : '#fff'; x.globalAlpha = .04 + al() * .1; const d = 1 + al() * 2.2; x.fillRect(X + al() * w, Y + al() * h, d, d); }
  x.restore(); x.globalAlpha = 1;
};

/* ── lettres de peintre d'enseignes (grille 4 × 6), montants gras, traverses fines ── */
const L = { A: '06,02,20,42,46|04,44', B: '00,06|00,30,41,42,33,03|33,44,45,36,06', C: '41,30,10,01,05,16,36,45', D: '00,06,26,44,42,20,00', E: '40,00,06,46|03,33', F: '40,00,06|03,33', G: '41,30,10,01,05,16,36,45,43,23', H: '00,06|40,46|03,43', I: '20,26|10,30|16,36', J: '40,45,36,16,05', K: '00,06|40,03,46', L: '00,06,46', M: '06,00,23,40,46', N: '06,00,46,40', O: '10,30,41,45,36,16,05,01,10', P: '06,00,30,41,42,33,03', Q: '10,30,41,45,36,16,05,01,10|24,46', R: '06,00,30,41,42,33,03|23,46', S: '41,30,10,01,02,13,33,44,45,36,16,05', T: '00,40|20,26', U: '00,05,16,36,45,40', V: '00,26,40', W: '00,16,22,36,40', X: '00,46|40,06', Y: '00,23,40|23,26', Z: '00,40,06,46', '0': '10,30,41,45,36,16,05,01,10', '1': '11,20,26|16,36', '2': '01,10,30,41,42,06,46', '3': '00,40,22,33,44,45,36,16,05', '4': '36,30,04,44', '5': '40,00,02,32,43,45,36,06', '6': '30,12,04,05,16,36,45,44,33,13', '7': '00,40,16', '8': '10,30,41,42,33,13,02,01,10|13,04,05,16,36,45,44,33', '9': '43,23,12,01,10,30,41,42,34,16', '&': '46,11,10,20,31,04,05,16,26,44', "'": '20,21', '-': '13,33', '.': '26,26', '!': '20,24|26,26', '?': '01,10,30,41,42,23,24|26,26', '/': '40,06', '°': '10,21,12,01,10', 'º': '10,21,12,01,10', '«': '22,13,24|42,33,44', '»': '12,23,14|32,43,34', ',': '26,17' };
const LARG = { '°': .55, 'º': .55, I: .62, '1': .62, '.': .4, "'": .4, ',': .4, '!': .4, M: 1.2, W: 1.2, ' ': .7 };
const ACC = { 'É': ['E', 1], 'È': ['E', -1], 'Ê': ['E', 0], 'Ô': ['O', 0], 'Â': ['A', 0], 'À': ['A', -1], 'Î': ['I', 0] };
K.mesure = (t, h, o) => { let w = 0; for (const ch of t.toUpperCase()) { const c = ACC[ch] ? ACC[ch][0] : ch; w += h * (LARG[c] || 1) * (o && o.etroit || .74) + h * .27; } return w - h * .27; };
K.lettres = (x, texte, cx, cy, h, couleur, o) => {
  o = o || {}; let W = K.mesure(texte, h, o), k = o.max && W > o.max ? o.max / W : 1; const al = K.hasard(texte.length * 77 + Math.round(h));
  const passe = (dx, dy, c, ep) => { x.strokeStyle = c; x.lineCap = o.rond ? 'round' : 'butt'; x.lineJoin = 'round'; let px = cx - W * k / 2;
    for (const ch of texte.toUpperCase()) { const a = ACC[ch], lc = a ? a[0] : ch, w = h * (LARG[lc] || 1) * (o.etroit || .74) * k, g = L[lc];
      if (g) for (const tr of g.split('|')) { const pts = tr.split(',').map((q) => [px + (+q[0]) / 4 * w + dx, cy - h / 2 + (+q[1]) / 6 * h + dy]); for (let i = 1; i < pts.length; i++) { const [a0, b0] = pts[i - 1], [a1, b1] = pts[i], vert = Math.abs(a1 - a0) < Math.abs(b1 - b0) * .8, e = h * (vert ? .2 : .155) * ep * Math.max(.75, k); x.lineWidth = e; x.beginPath(); const ux = a1 - a0, uy = b1 - b0, n = Math.hypot(ux, uy) || 1, d = e * .3; x.moveTo(a0 - ux / n * d, b0 - uy / n * d); x.lineTo(a1 + ux / n * d + .01, b1 + uy / n * d); x.stroke(); } if (!o.sansEmp) for (const [ex, ey] of [pts[0], pts[pts.length - 1]]) if (h > 30 && Math.abs(ey - cy - dy) > h * .42) { x.lineWidth = h * .075 * ep; x.beginPath(); x.moveTo(ex - w * .17, ey); x.lineTo(ex + w * .17, ey); x.stroke(); } }
      if (a) { x.lineWidth = h * .1 * ep; const ty = cy - h / 2 - h * .14 + dy, mx = px + w / 2 + dx; x.beginPath(); if (a[1] === 0) { x.moveTo(mx - w * .25, ty + h * .04); x.lineTo(mx, ty - h * .08); x.lineTo(mx + w * .25, ty + h * .04); } else { x.moveTo(mx - a[1] * w * .2, ty + h * .05); x.lineTo(mx + a[1] * w * .25, ty - h * .09); } x.stroke(); }
      px += w + h * .27 * k; } };
  if (o.ombre !== null) passe(h * .07, h * .08, o.ombre || 'rgba(30,12,8,.55)', .95);
  if (o.liseret) passe(0, 0, o.liseret, 1.55);
  passe(0, 0, couleur, 1); if (o.reflet !== null && h > 40) { x.globalAlpha = .45; passe(-h * .02, -h * .025, '#fff', .28); x.globalAlpha = 1; }
};

/* ── atlas : cases rangées par étagères ── */
K.atlas = (taille) => {
  const [c, x] = K.toile(taille, taille); let px = 0, py = 0, hl = 0; const cases = {};
  return { c, x, cases, taille,
    prendre(nom, w, h, peindre) { w = Math.ceil(w); h = Math.ceil(h); if (px + w + 4 > taille) { px = 0; py += hl + 4; hl = 0; } if (py + h > taille) { console.warn('atlas plein', nom); py = 0; px = 0; }
      const X = px + 2, Y = py + 2; px += w + 4; hl = Math.max(hl, h + 4 - 4); x.save(); x.translate(X, Y); x.beginPath(); x.rect(-2, -2, w + 4, h + 4); x.clip(); peindre(x, w, h); x.restore();
      return cases[nom] = { u0: (X + .5) / taille, u1: (X + w - .5) / taille, v0: 1 - (Y + h - .5) / taille, v1: 1 - (Y + .5) / taille, w, h }; },
    reste() { return taille - py - hl; } };
};

/* ── bâtisseur : tout s'ajoute à de grands tableaux, une seule pièce à la fin ── */
const tmp = new T.Color();
K.batisseur = () => {
  let P = [], N = [], U = [], C = []; const calques = { '': [P, N, U, C] }; let M = new T.Matrix4(); const pile = [], v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3();
  const B = {
    pousser(x, y, z, ry, rx, rz) { pile.push(M.clone()); const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')); m.setPosition(x || 0, y || 0, z || 0); M.multiply(m); return B; },
    tirer() { M = pile.pop(); return B; },
    /* triangle ; uv = [[u,v]×3] */
    tri(p, uv, coul) { const q = p.map((s) => new T.Vector3(s[0], s[1], s[2]).applyMatrix4(M)); n.copy(a.subVectors(q[1], q[0]).cross(b.subVectors(q[2], q[0]))).normalize(); tmp.set(coul || '#ffffff'); for (let i = 0; i < 3; i++) { P.push(q[i].x, q[i].y, q[i].z); N.push(n.x, n.y, n.z); U.push(uv[i][0], uv[i][1]); C.push(tmp.r, tmp.g, tmp.b); } return B; },
    /* quadrilatère bas-gauche, bas-droit, haut-droit, haut-gauche ; r = case de l'atlas */
    quad(p0, p1, p2, p3, r, coul) { const u = [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]; B.tri([p0, p1, p2], [u[0], u[1], u[2]], coul); B.tri([p0, p2, p3], [u[0], u[2], u[3]], coul); return B; },
    /* portion d'une case proportionnelle à la taille réelle (matières répétées) */
    part(r, w, h, ppc, al) { const W = r.u1 - r.u0, H = r.v1 - r.v0, du = Math.min(W, W * w * ppc / r.w), dv = Math.min(H, H * h * ppc / r.h), ou = (al ? al() : 0) * (W - du), ov = (al ? al() : 0) * (H - dv); return { u0: r.u0 + ou, u1: r.u0 + ou + du, v0: r.v0 + ov, v1: r.v0 + ov + dv }; },
    /* pavé droit centré en x,z, posé à y ; faces : f (avant +z), a (arrière), g, d, h (dessus), b */
    boite(x, y, z, l, h, p, r, coul, o) { o = o || {}; const x0 = x - l / 2, x1 = x + l / 2, y1 = y + h, z0 = z - p / 2, z1 = z + p / 2, f = o.faces || 'fagdh', ppc = o.ppc || 16, al = o.al;
      const R_ = (w, hh, k) => (o.cases && o.cases[k]) || (o.entier ? r : B.part(r, w, hh, ppc, al)), c = (k) => (o.couls && o.couls[k]) || coul;
      if (f.includes('f')) B.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], R_(l, h, 'f'), c('f'));
      if (f.includes('a')) B.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], R_(l, h, 'a'), c('a'));
      if (f.includes('g')) B.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], R_(p, h, 'g'), c('g'));
      if (f.includes('d')) B.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], R_(p, h, 'd'), c('d'));
      if (f.includes('h')) B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], R_(l, p, 'h'), c('h'));
      if (f.includes('b')) B.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], R_(l, p, 'b'), c('b'));
      return B; },
    /* barre entre deux points (nylon, gouttière, rail, rambarde) */
    barre(p, q, e, r, coul) { const d = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); if (L < 1e-4) return B; pile.push(M.clone()); const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); m.setPosition(p[0], p[1], p[2]); M.multiply(m); B.boite(0, 0, 0, e, L, e, r, coul, { faces: 'fagdh', entier: true }); return B.tirer(); },
    /* solide de révolution : profil [[rayon, y]…] */
    tour(x, y, z, profil, n_, r, coul, o) { o = o || {}; const W = r.u1 - r.u0; for (let j = 1; j < profil.length; j++) { const [r0, y0] = profil[j - 1], [r1, y1] = profil[j]; for (let i = 0; i < n_; i++) { const a0 = i / n_ * PI * 2, a1 = (i + 1) / n_ * PI * 2, pt = (rr, yy, aa) => [x + Math.sin(aa) * rr, y + yy, z + Math.cos(aa) * rr], c = o.raies && i % 2 ? o.raies : coul; const u0 = r.u0 + W * (i % 4) / 4, u1 = u0 + W / 4, uv = [[u0, r.v0], [u1, r.v0], [u1, r.v1], [u0, r.v1]]; if (r0 > 1e-4) B.tri([pt(r0, y0, a0), pt(r0, y0, a1), pt(r1, y1, a1)], [uv[0], uv[1], uv[2]], c); if (r1 > 1e-4) B.tri([pt(r0, y0, a0), pt(r1, y1, a1), pt(r1, y1, a0)], [uv[0], uv[2], uv[3]], c); } } return B; },
    cyl(x, y, z, rr, h, r, coul, n_) { return B.tour(x, y, z, [[0, 0], [rr, 0], [rr, h], [0, h]], n_ || 10, r, coul); },
    /* prisme le long de x : profil [[z,y]…] dans le sens z croissant puis retour ; flancs + deux pignons */
    prisme(x0, x1, prof, r, coul, o) { o = o || {}; const ppc = o.ppc || 16; for (let i = 0; i < prof.length - 1; i++) { const [za, ya] = prof[i], [zb, yb] = prof[i + 1], L = Math.hypot(zb - za, yb - ya); B.quad([x0, ya, za], [x0, yb, zb], [x1, yb, zb], [x1, ya, za], r, coul); } if (o.pignons) { for (const [x, s] of [[x0, -1], [x1, 1]]) { for (let i = 1; i < prof.length - 1; i++) { const q = [prof[0], prof[i], prof[i + 1]].map(([z, y]) => [x, y, z]); if (s < 0) q.reverse(); B.tri(q, q.map((s_) => [o.pignons.u0 + (o.pignons.u1 - o.pignons.u0) * Math.min(1, Math.abs(s_[2] - prof[0][0]) / 20), o.pignons.v0 + (o.pignons.v1 - o.pignons.v0) * Math.min(1, Math.abs(s_[1] - prof[0][1]) / 20)]), o.couleurPignon || coul); } } } return B; },
    calque(nom) { [P, N, U, C] = calques[nom || ''] = calques[nom || ''] || [[], [], [], []]; return B; },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); return g; },
    get triangles() { return P.length / 9; }
  };
  return B;
};
})(typeof window !== 'undefined' ? window : globalThis);

/* Le Blob · Saint-Flocon : tout ce que le décorateur a peint (atlas des façades, enseignes, vitrines ; le sol ; le ciel). */
(function (R) {
'use strict';
const BL = R.BL, K = BL.bourgKit, PI = Math.PI, ton = K.ton, peint = K.peinture, lettres = K.lettres;
const rect = (x, c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
const rond = (x, c, X, Y, r) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 2 * PI); x.fill(); };
const ell = (x, c, X, Y, rx, ry, a) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, rx, ry, a || 0, 0, 2 * PI); x.fill(); };
const poly = (x, c, pts) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
const trait = (x, c, ep, pts) => { x.strokeStyle = c; x.lineWidth = ep; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); };
const lueur = (x, X, Y, r, c0, c1) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); };
BL.bourgPeindre = { rect, rond, ell, poly, trait, lueur };

/* ── matières communes, blanches ou grises : la couleur vient des sommets ── */
BL.bourgPeindre.matieres = (A, al) => {
  A.prendre('blanc', 24, 24, (x, w, h) => rect(x, '#fff', -2, -2, w + 4, h + 4));
  A.prendre('crepi', 384, 320, (x, w, h) => { peint(x, -2, -2, w + 4, h + 4, '#ece8e2', al, { force: .2, dense: .9, grain: 1.6 }); for (let i = 0; i < 40; i++) { lueur(x, al() * w, al() * h, 14 + al() * 36, al() < .55 ? 'rgba(90,70,50,.13)' : 'rgba(255,255,255,.2)', 'rgba(0,0,0,0)'); } });
  A.prendre('tuiles', 448, 320, (x, w, h) => { rect(x, '#8a8580', -2, -2, w + 4, h + 4); const th = 19, tw = 17; for (let j = -1; j * th < h + th; j++) for (let i = -1; i * tw < w + tw; i++) { const X = i * tw + (j % 2 ? tw / 2 : 0), Y = j * th, v = 170 + al() * 80 | 0; x.fillStyle = `rgb(${v},${v - 4},${v - 8})`; x.beginPath(); x.moveTo(X + .8, Y); x.lineTo(X + tw - .8, Y); x.lineTo(X + tw - .8, Y + th - 4); x.quadraticCurveTo(X + tw / 2, Y + th + 3, X + .8, Y + th - 4); x.fill(); trait(x, 'rgba(255,255,255,.45)', 2, [[X + 3, Y + 2], [X + 3, Y + th - 5]]); trait(x, 'rgba(30,12,8,.75)', 3.5, [[X + 1, Y + th - 2], [X + tw / 2, Y + th + 2], [X + tw - 1, Y + th - 2]]); } for (let i = 0; i < 22; i++) lueur(x, al() * w, al() * h, 20 + al() * 40, al() < .6 ? 'rgba(60,50,30,.28)' : 'rgba(255,240,220,.2)', 'rgba(0,0,0,0)'); });
  A.prendre('bois', 256, 160, (x, w, h) => { peint(x, -2, -2, w + 4, h + 4, '#e8e0d4', al, { angle: 0, force: .35, dense: 1.4 }); for (let y = 0; y < h; y += 24) { trait(x, 'rgba(50,30,15,.55)', 2, [[0, y], [w, y]]); for (let k = 0; k < 6; k++) trait(x, 'rgba(90,55,30,.28)', 1, [[al() * w, y + 3 + al() * 18], [al() * w, y + 3 + al() * 18]]); } });
  A.prendre('carton', 256, 40, (x, w, h) => { rect(x, '#c9a56c', -2, -2, w + 4, h + 4); for (let i = 0; i < w; i += 7) ell(x, 'rgba(90,60,25,.45)', i + 3, h / 2, 2.2, h * .3); rect(x, '#e8d3a4', -2, -2, w + 4, 8); rect(x, '#dcc08a', -2, h - 6, w + 4, 8); });
  A.prendre('brique', 224, 208, (x, w, h) => { rect(x, '#d9d0c4', -2, -2, w + 4, h + 4); for (let j = 0; j * 11 < h; j++) for (let i = -1; i * 26 < w; i++) { const v = 150 + al() * 90 | 0; rect(x, `rgb(${v},${v * .9 | 0},${v * .86 | 0})`, i * 26 + (j % 2) * 13 + 1, j * 11 + 1, 24, 9); } });
  A.prendre('halo', 128, 128, (x, w) => { x.clearRect(-2, -2, w + 4, w + 4); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(.7, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  A.prendre('reflet', 128, 192, (x, w, h) => { x.clearRect(-2, -2, w + 4, h + 4); for (let i = 0; i < 260; i++) { const u = .5 + (al() - .5) * (al() * .9 + .1), v = al() * al(), L = 3 + al() * 14, l = 5 + al() * 20; x.fillStyle = `rgba(255,255,255,${(.22 * (1 - v) * (1 - Math.abs(u - .5) * 1.7)).toFixed(3)})`; x.beginPath(); x.ellipse(u * w, h - v * h * .96 - 4, l / 2, L / 4, 0, 0, 7); x.fill(); } });
  /* fenêtres allumées (trois humeurs) et éteinte */
  const fen = (nom, peindre) => A.prendre(nom, 56, 76, (x, w, h) => { peindre(x, w, h); trait(x, '#4a2c1c', 3.5, [[w / 2, 0], [w / 2, h]]); trait(x, '#4a2c1c', 3, [[0, h * .34], [w, h * .34]]); x.strokeStyle = '#4a2c1c'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); });
  const chaud = (x, w, h, a, b) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(-2, -2, w + 4, h + 4); };
  fen('fen0', (x, w, h) => { chaud(x, w, h, '#ffe9a8', '#f2a246'); poly(x, '#d8643c', [[0, 0], [w * .42, 0], [w * .16, h * .55], [w * .24, h], [0, h]]); poly(x, '#d8643c', [[w, 0], [w * .58, 0], [w * .84, h * .55], [w * .76, h], [w, h]]); lueur(x, w * .5, h * .45, 22, 'rgba(255,255,230,.9)', 'rgba(255,240,180,0)'); });
  fen('fen1', (x, w, h) => { chaud(x, w, h, '#ffd27a', '#c96a2c'); ell(x, '#5a3020', w * .68, h * .62, 9, 11); rect(x, '#5a3020', w * .5, h * .72, 22, 30); poly(x, '#fff0c8', [[w * .14, h * .46], [w * .4, h * .46], [w * .34, h * .3], [w * .2, h * .3]]); trait(x, '#5a3020', 2, [[w * .27, h * .46], [w * .27, h]]); });
  fen('fen2', (x, w, h) => { chaud(x, w, h, '#fff2c4', '#eeb45a'); for (let i = 0; i < 6; i++) rect(x, 'rgba(150,90,40,.45)', 0, i * 7, w, 3); ell(x, '#3f7a52', w * .28, h * .8, 9, 12); rect(x, '#8a4a2c', w * .18, h * .86, 13, 12); });
  fen('fenN', (x, w, h) => { chaud(x, w, h, '#4a6a92', '#1c2c48'); trait(x, 'rgba(220,235,255,.5)', 5, [[8, h * .62], [w * .72, 10]]); trait(x, 'rgba(220,235,255,.3)', 2.5, [[14, h * .85], [w * .9, h * .2]]); });
};

/* ── façades : mur peint, chaînages, encadrements, porte ; rend les rectangles des fenêtres (en cm depuis le bas gauche) ── */
BL.bourgPeindre.facade = (A, nom, l, h, o, al) => {
  const p = 20, fen = [];
  A.prendre(nom, l * p, h * p, (x, w, H) => {
    peint(x, -2, -2, w + 4, H + 4, o.c, al, { force: .16, grain: 1.2 });
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,230,190,.14)'); g.addColorStop(.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(50,25,20,.34)'); x.fillStyle = g; x.fillRect(0, 0, w, H);
    for (let i = 0; i < 7; i++) { const X = al() * w, Y = al() * H * .6, L = 12 + al() * 60; const gg = x.createLinearGradient(0, Y, 0, Y + L); gg.addColorStop(0, 'rgba(70,45,30,.22)'); gg.addColorStop(1, 'rgba(70,45,30,0)'); x.fillStyle = gg; x.fillRect(X, Y, 3 + al() * 6, L); }
    if (o.brique) for (let i = 0; i < 9; i++) { const X = al() * w, Y = al() * H; for (let k = 0; k < 7; k++) rect(x, ton('#b4603e', al() * .3 - .15), X + (k % 3) * 17 + (k > 2 ? 8 : 0), Y + (k / 3 | 0) * 9, 15, 7); }
    const clair = o.clair || '#f4e6c6';
    rect(x, ton(o.c, -.3), 0, H - p * .9, w, p * .9); for (let X = 0; X < w; X += 34) trait(x, 'rgba(0,0,0,.3)', 1.5, [[X, H - p * .9], [X, H]]); trait(x, 'rgba(255,255,255,.35)', 3, [[0, H - p * .9], [w, H - p * .9]]);
    if (o.pierres !== false) for (const X of [0, w]) for (let j = 0; j * 17 < H - p; j++) { const L = j % 2 ? 26 : 16; rect(x, ton(clair, -.05 - al() * .12), X ? w - L : 0, j * 17 + 8, L, 14); trait(x, 'rgba(60,35,20,.35)', 1.5, [[X ? w - L : 0, j * 17 + 22], [X ? w : L, j * 17 + 22]]); }
    rect(x, clair, 0, 0, w, 11); rect(x, 'rgba(50,25,10,.35)', 0, 11, w, 5);
    for (const et of o.etages || []) { rect(x, clair, 0, H - et * p - 4, w, 8); rect(x, 'rgba(50,25,10,.28)', 0, H - et * p + 4, w, 4); }
    for (const [cx, bas, lf, hf, nuit] of o.fen || []) { const X = cx * p, Y = H - (bas + hf) * p, W = lf * p, Hf = hf * p; rect(x, 'rgba(40,20,10,.35)', X - W / 2 - 4, Y - 5, W + 14, Hf + 14); rect(x, clair, X - W / 2 - 6, Y - 8, W + 12, Hf + 14); rect(x, ton(clair, .25), X - W / 2 - 6, Y - 12, W + 12, 6); rect(x, '#2a1a18', X - W / 2, Y, W, Hf); fen.push([cx - l / 2, bas, lf, hf, nuit]); }
    for (const [cx, lp, hp, c] of o.portes || []) { const X = cx * p - lp * p / 2, Y = H - hp * p; rect(x, clair, X - 7, Y - 10, lp * p + 14, hp * p + 10); rect(x, c, X, Y, lp * p, hp * p); peint(x, X, Y, lp * p, hp * p, c, al, { force: .3 }); x.strokeStyle = ton(c, -.45); x.lineWidth = 3; for (const k of [.08, .54]) x.strokeRect(X + 7, Y + hp * p * k, lp * p - 14, hp * p * .36); rond(x, '#f2c95a', X + lp * p - 11, Y + hp * p * .55, 4); }
    if (o.plus) o.plus(x, w, H, p, al);
  });
  return fen;
};

/* ── enseignes : planche peinte, filet, lettres ombrées ── */
BL.bourgPeindre.enseigne = (A, nom, l, h, lignes, fond, encre, al, o) => {
  o = o || {}; const p = o.p || 26;
  return A.prendre(nom, l * p, h * p, (x, w, H) => {
    peint(x, -2, -2, w + 4, H + 4, fond, al, { angle: 0, force: .2 });
    x.strokeStyle = o.filet || encre; x.lineWidth = 3; x.strokeRect(4, 4, w - 8, H - 8); 
    const n = lignes.length, sombre = parseInt(encre.slice(1, 3), 16) + parseInt(encre.slice(3, 5), 16) < 270; lignes.forEach((t, i) => { const hl = n === 1 ? H * .62 : i ? H * .31 : H * .4, y = n === 1 ? H * .52 : i ? H * .74 : H * .31; lettres(x, t, w / 2, y, hl, encre, { max: w - 30, ombre: sombre ? null : o.ombre, reflet: null }); });
    
    for (let i = 0; i < 25; i++) rect(x, al() < .5 ? 'rgba(255,240,210,.35)' : 'rgba(60,35,15,.3)', al() * w, al() * H, 1 + al() * 3, 1 + al() * 2);
  });
};

/* ── vitrines : un intérieur chaud rempli de choses ── */
const OBJ = {
  seau: (x, X, Y, s, c) => { poly(x, c, [[X - s, Y - s * 1.5], [X + s, Y - s * 1.5], [X + s * .7, Y], [X - s * .7, Y]]); x.strokeStyle = '#4a3a30'; x.lineWidth = 2; x.beginPath(); x.arc(X, Y - s * 1.5, s, PI, 0); x.stroke(); ell(x, ton(c, .4), X, Y - s * 1.5, s, s * .22); },
  bocal: (x, X, Y, s, c) => { rect(x, 'rgba(255,255,255,.55)', X - s * .7, Y - s * 1.9, s * 1.4, s * 1.9); for (let i = 0; i < 7; i++) ell(x, ton(c, (i % 3) * .15 - .1), X - s * .4 + (i % 3) * s * .4, Y - s * .25 - (i / 3 | 0) * s * .5, s * .2, s * .32, .5); rect(x, '#b83c2c', X - s * .8, Y - s * 2.15, s * 1.6, s * .3); },
  chapeau: (x, X, Y, s, c) => { rect(x, '#b98a54', X - 2, Y - s, 4, s); ell(x, '#e0b98c', X, Y - s * 1.3, s * .55, s * .65); ell(x, c, X, Y - s * 1.75, s * 1.25, s * .3); ell(x, c, X, Y - s * 2.05, s * .65, s * .5); rect(x, ton(c, -.45), X - s * .62, Y - s * 1.98, s * 1.24, s * .18); },
  bobine: (x, X, Y, s, c) => { rect(x, c, X - s * .65, Y - s * 1.6, s * 1.3, s * 1.4); for (let i = 0; i < 6; i++) trait(x, ton(c, .35), 1.2, [[X - s * .65, Y - s * 1.45 + i * s * .22], [X + s * .65, Y - s * 1.55 + i * s * .22]]); rect(x, '#d9ab70', X - s * .9, Y - s * 1.85, s * 1.8, s * .3); rect(x, '#d9ab70', X - s * .9, Y - s * .25, s * 1.8, s * .3); },
  bouteille: (x, X, Y, s, c) => { rect(x, c, X - s * .45, Y - s * 1.6, s * .9, s * 1.6); rect(x, c, X - s * .17, Y - s * 2.4, s * .34, s); rect(x, '#f4ead0', X - s * .45, Y - s * 1.1, s * .9, s * .6); rect(x, 'rgba(255,255,255,.5)', X - s * .3, Y - s * 1.55, s * .13, s * 1.4); },
  pain: (x, X, Y, s, c) => { ell(x, c, X, Y - s * .55, s * 1.2, s * .6); for (let i = -1; i < 2; i++) trait(x, '#f6dca6', 2.5, [[X + i * s * .5 - 3, Y - s * .85], [X + i * s * .5 + 3, Y - s * .3]]); },
  boite: (x, X, Y, s, c) => { rect(x, c, X - s, Y - s * 1.2, s * 2, s * 1.2); rect(x, '#f4ead0', X - s * .7, Y - s * .85, s * 1.4, s * .45); rect(x, ton(c, -.35), X - s, Y - s * 1.2, s * 2, 3); },
  casque: (x, X, Y, s) => { rect(x, '#8a2c34', X - s, Y - s * .9, s * 2, s * .9); rect(x, '#8a2c34', X + s * .7, Y - s * 2, s * .35, s * 2); ell(x, '#cfdce0', X, Y - s * 2.3, s * 1.1, s * .95); ell(x, '#e0b08c', X - s * .1, Y - s * 1.5, s * .5, s * .6); ell(x, '#5a3422', X - s * .1, Y - s * 1.85, s * .55, s * .35); },
  velo: (x, X, Y, s, c) => { x.strokeStyle = c; x.lineWidth = 3; for (const d of [-s, s]) { x.beginPath(); x.arc(X + d, Y - s * .7, s * .7, 0, 2 * PI); x.stroke(); } trait(x, c, 3, [[X - s, Y - s * .7], [X - s * .2, Y - s * 1.6], [X + s * .7, Y - s * 1.6], [X, Y - s * .7], [X - s, Y - s * .7]]); trait(x, c, 3, [[X + s, Y - s * .7], [X + s * .6, Y - s * 2]]); }
};
BL.bourgPeindre.vitrine = (A, nom, l, h, o, al) => A.prendre(nom, l * 20, h * 20, (x, w, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff0bc'); g.addColorStop(.55, o.fond || '#f6b557'); g.addColorStop(1, '#a8522a'); x.fillStyle = g; x.fillRect(-2, -2, w + 4, H + 4);
  lueur(x, w * .5, 0, w * .55, 'rgba(255,255,235,.85)', 'rgba(255,240,190,0)');
  for (let i = 0; i < w; i += 26) rect(x, 'rgba(140,70,30,.12)', i, 0, 10, H);
  const C = o.couleurs || ['#c8402c', '#2f7a72', '#e8c04a', '#4a5a9a'];
  for (const [rang, y] of [[0, H * .46], [1, H - 7]]) { rect(x, '#6a3820', 0, y, w, 6); rect(x, '#e8b878', 0, y, w, 2); if (o.objet) { const s = H * (rang ? .17 : .13); for (let X = s * 1.6, i = rang; X < w - s; X += s * 2.7, i++) OBJ[o.objet[i % o.objet.length]](x, X + (al() - .5) * 4, y, s * (.85 + al() * .3), C[(i * 3 + rang) % C.length]); } }
  if (o.plus) o.plus(x, w, H, al);
  if (o.texte) { const t = o.texte; const th = Math.min(H * .17, 20); x.save(); rect(x, 'rgba(255,248,225,.92)', w * .06, H * .52, w * .88, th * 1.7); lettres(x, t, w / 2, H * .52 + th * .85, th, '#b4281c', { max: w * .8, ombre: null, reflet: null, sansEmp: true }); x.restore(); }
  poly(x, 'rgba(255,255,255,.16)', [[w * .08, H], [w * .3, H], [w * .62, 0], [w * .4, 0]]); poly(x, 'rgba(255,255,255,.1)', [[w * .36, H], [w * .42, H], [w * .74, 0], [w * .68, 0]]);
  const n = o.carreaux || Math.max(2, Math.round(l / 3)); for (let i = 1; i < n; i++) trait(x, '#4a2616', 4, [[w * i / n, 0], [w * i / n, H]]); trait(x, '#4a2616', 3, [[0, H * .17], [w, H * .17]]); x.strokeStyle = '#4a2616'; x.lineWidth = 6; x.strokeRect(0, 0, w, H);
});

/* ── le sol : pavés vernis, trottoirs, place en rosace, ballast, quai ; salissures d'atelier ── */
BL.bourgPeindre.sol = function* (al, D) {
  const W = 2048, H = 1280, s = W / 120, [c, x] = K.toile(W, H), X = (v) => (v + 60) * s, Z = (v) => (v + 37.5) * s;
  const zone = (x0, x1, z0, z1, col, o) => peint(x, X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s, col, al, o);
  zone(-60, 60, -37.5, 37.5, '#8f8272', { force: .3, grain: 1.2, dense: .7, pas: 1.6, angle: .5 });
  /* dallage des trottoirs sous les maisons */
  for (let v = -31; v < 37.5; v += 2.6) trait(x, 'rgba(60,45,35,.28)', 2, [[0, Z(v)], [W, Z(v)]]);
  for (let u = -60; u < 60; u += 3.1) trait(x, 'rgba(60,45,35,.2)', 2, [[X(u), Z(-31)], [X(u), H]]);
  /* herbe peinte et terre aux recoins */
  for (const [u, v, r] of D.herbes) for (let i = 0; i < r * r * 22; i++) { const a = al() * 7, d = Math.sqrt(al()) * r; ell(x, ['#5f7a3a', '#748c3e', '#4c6636', '#8a9a48'][i % 4], X(u + Math.cos(a) * d), Z(v + Math.sin(a) * d * .7), 3 + al() * 6, 2 + al() * 4, al() * 3); }
  const paves = (x0, x1, z0, z1, base) => { x.save(); x.beginPath(); x.rect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); x.clip(); rect(x, '#2e2a34', X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); const pw = 1.05 * s, ph = .82 * s; for (let j = 0; j * ph < (z1 - z0) * s + ph; j++) for (let i = -1; i * pw < (x1 - x0) * s + pw; i++) { const a = X(x0) + i * pw + (j % 2) * pw / 2 + (al() - .5) * 2, b = Z(z0) + j * ph + (al() - .5) * 2, t = ton(base, (al() - .5) * .34); x.fillStyle = t; x.beginPath(); x.roundRect(a + 1.3, b + 1.3, pw - 2.6, ph - 2.6, 5); x.fill(); rect(x, 'rgba(190,205,255,.3)', a + 4, b + 2.5, pw - 8, 2); rect(x, 'rgba(10,5,20,.3)', a + 3, b + ph - 4.5, pw - 6, 2.5); if (al() < .07) ell(x, 'rgba(255,215,170,.4)', a + pw / 2, b + ph / 2, pw * .22, ph * .12); } x.restore(); };
  yield 5;
  for (const [x0, x1, z0, z1] of D.rues) { paves(x0, x1, z0, z1, '#7e7480'); x.getImageData(0, 0, 1, 1); yield 5; }
  /* la place : rosace de pavés autour de la fontaine */
  paves(-1, 28, -6, 14, '#ac8c7a');
  x.save(); x.beginPath(); x.rect(X(-1), Z(-6), 29 * s, 20 * s); x.clip();
  for (let r = 4.6; r < 22; r += 1.15) { const n = Math.round(r * 6.2); for (let i = 0; i < n; i++) { const a = (i + (Math.round(r) % 2) * .5) / n * 2 * PI, k = Math.round((r - 4.6) / 1.15); x.save(); x.translate(X(13 + Math.cos(a) * r), Z(5 + Math.sin(a) * r)); x.rotate(a); x.fillStyle = ton(k % 5 === 4 ? '#b06a50' : '#a89080', (al() - .5) * .3); x.beginPath(); x.roundRect(-.52 * s, -.48 * s, 1.03 * s, .94 * s, 5); x.fill(); rect(x, 'rgba(255,235,220,.22)', -.4 * s, -.42 * s, .8 * s, 2); x.restore(); } }
  x.restore(); x.strokeStyle = '#d8c6a4'; x.lineWidth = 7; x.strokeRect(X(-1), Z(-6), 29 * s, 20 * s);
  x.getImageData(0, 0, 1, 1); yield 5;
  /* bordures de trottoir */
  for (const [x0, x1, z0, z1] of D.rues) { const h = x1 - x0 > z1 - z0; for (const [a, b] of h ? [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]]] : [[[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]]) { x.setLineDash([2.4 * s, 4]); trait(x, '#a89a88', 4, [[X(a[0]), Z(a[1])], [X(b[0]), Z(b[1])]]); x.setLineDash([]); } }
  /* les rues se recroisent : les carrefours repassent par-dessus les bordures */
  for (const [x0, x1] of [[-44, -37], [-9, -1], [28, 35]]) for (const [z0, z1] of [[-14, -6], [14, 22]]) paves(x0 + .1, x1 - .1, z0 + .1, z1 - .1, '#7e7480');
  /* ballast et quai */
  zone(-60, 60, -37.5, -31, '#6e6058', { force: .4, grain: 2.5 }); for (let i = 0; i < 5200; i++) ell(x, ton('#8a7a6e', al() * .8 - .4), al() * W, Z(-37.5 + al() * 6.5), 2 + al() * 3, 1.5 + al() * 2.5, al() * 3);
  for (let u = -60; u < -29.5; u += 1.5) { rect(x, ton('#a8825a', al() * .3 - .15), X(u), Z(-31), 1.5 * s - 2, 3 * s); } rect(x, '#e8e0c8', 0, Z(-31) + 2, X(-29.5), 7); rect(x, '#e8c040', 0, Z(-28.6), X(-29.5), 5);
  /* berges */
  for (const u of [-29, -19]) { rect(x, '#cbbd9c', X(u) - 11, 0, 22, H); for (let v = 0; v < H; v += 34) trait(x, 'rgba(70,50,30,.5)', 2, [[X(u) - 11, v], [X(u) + 11, v]]); }
  x.getImageData(0, 0, 1, 1); yield 5;
  /* ombre de contact autour des murs */
  x.save(); x.shadowColor = 'rgba(18,8,26,.85)'; x.shadowBlur = 30; x.shadowOffsetX = W * 2; x.fillStyle = '#000'; for (const [x0, x1, z0, z1] of D.pieds) x.fillRect(X(x0) - W * 2, Z(z0), (x1 - x0) * s, (z1 - z0) * s); x.restore();
  x.getImageData(0, 0, 1, 1); yield 5;
  /* bouches d'égout */
  for (const [u, v] of D.egouts) { rond(x, '#2a2226', X(u), Z(v), 1.75 * s); rond(x, '#8a7668', X(u), Z(v), 1.55 * s); rond(x, '#4a3c3c', X(u), Z(v), 1.25 * s); for (let i = -3; i <= 3; i++) trait(x, '#9a8676', 3, [[X(u) - 1 * s, Z(v) + i * 6], [X(u) + 1 * s, Z(v) + i * 6]]); }
  /* peintures au sol, flaques vernies, repères d'accessoiriste */
  for (let i = 0; i < 90; i++) lueur(x, al() * W, al() * H, 20 + al() * 70, al() < .6 ? 'rgba(25,15,35,.2)' : 'rgba(255,210,160,.12)', 'rgba(0,0,0,0)');
  for (let i = 0; i < 46; i++) { const [x0, x1, z0, z1] = D.rues[i % D.rues.length]; const u = x0 + al() * (x1 - x0), v = z0 + al() * (z1 - z0); ell(x, 'rgba(120,140,200,.22)', X(u), Z(v), 8 + al() * 30, 4 + al() * 11); ell(x, 'rgba(255,190,130,.16)', X(u) - 6, Z(v) - 2, 5 + al() * 14, 2 + al() * 4); }
  for (const [u, v] of [[-52, 18], [20, -10], [46, 18]]) { rect(x, 'rgba(235,225,190,.85)', X(u), Z(v), 22, 6); rect(x, 'rgba(235,225,190,.85)', X(u) + 8, Z(v) - 8, 6, 22); }
  return c;
};

/* ── le ciel peint sur sa toile de fond ── */
BL.bourgPeindre.ciel = (al) => {
  const W = 2048, H = 512, [c, x] = K.toile(W, H), g = x.createLinearGradient(0, 0, 0, H);
  for (const [k, v] of [[0, '#25356a'], [.28, '#4a5c9a'], [.46, '#a9789c'], [.6, '#f08a62'], [.72, '#ffc078'], [1, '#ffd9a0']]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.lineCap = 'round';
  for (let i = 0; i < 1500; i++) { const y = al() * H, a = al(); x.strokeStyle = a < .5 ? 'rgba(255,225,200,.07)' : 'rgba(40,30,90,.07)'; x.lineWidth = 4 + al() * 14; const X = al() * W; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + 50, y - 8 + al() * 16, X + 80 + al() * 90, y); x.stroke(); }
  const nuage = (cx, cy, e) => { for (const [dx, dy, col] of [[0, 8, '#8a5a86'], [0, 0, '#f49a72'], [-5, -6, '#ffd3a2']]) for (let i = 0; i < 11; i++) ell(x, col, cx + dx + (i - 5) * 17 * e, cy + dy + Math.sin(i * 2.3) * 7 * e - Math.max(0, 3 - Math.abs(i - 5)) * 8 * e, (24 - Math.abs(i - 5) * 2.4) * e, (14 - Math.abs(i - 5) * 1.2) * e); };
  for (const [a, b, e] of [[150, 200, 1.4], [520, 150, .9], [840, 235, 1.1], [1270, 165, 1.3], [1640, 225, .9], [1920, 145, 1.1]]) nuage(a, b, e);
  for (let i = 0; i < 70; i++) rond(x, '#fff3d0', al() * W, al() * H * .25, al() * 1.8);
  const colline = (y, col, a, f) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let u = 0; u <= W; u += 16) x.lineTo(u, y + Math.sin(u * f) * a + Math.sin(u * f * 2.7 + 2) * a * .4); x.lineTo(W, H); x.fill(); };
  colline(330, '#8a5c84', 26, .006); colline(370, '#5e4a72', 22, .011);
  for (let i = 0; i < 70; i++) { const u = al() * W, y = 378 + al() * 30; rect(x, '#3c3058', u, y, 18 + al() * 20, 22); poly(x, '#6e3c4c', [[u - 3, y], [u + 14, y - 14], [u + 33, y]]); if (al() < .7) rect(x, '#ffcf70', u + 7, y + 6, 5, 7); }
  poly(x, '#3c3058', [[1180, 410], [1180, 330], [1194, 300], [1208, 330], [1208, 410]]);
  colline(425, '#3a3452', 16, .017);
  return c;
};
})(typeof window !== 'undefined' ? window : globalThis);

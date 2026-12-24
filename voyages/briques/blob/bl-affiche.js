/* Le Blob · l'affiche : 1080 × 1530, peinte sur toile d'après la partie.
   BL.affiche(image (ignorée), { cran, mentions, degats, accroche, noms, graine, objet }) → canvas · BL.afficheGarder(canvas) → Promise */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {}; if (typeof document === 'undefined') return;
const L = 1080, H = 1530, SERIF = 'Georgia, "Times New Roman", serif';
const hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
/* un texte centré qui tient dans la largeur */
const ligne = (x, txt, cx, y, taille, max, style = 'bold') => { x.font = `${style} ${taille}px ${SERIF}`; const w = x.measureText(txt).width; if (w > max) x.font = `${style} ${Math.floor(taille * max / w)}px ${SERIF}`; x.textAlign = 'center'; return () => { x.strokeText(txt, cx, y); x.fillText(txt, cx, y); }; };

/* le titre baveux : les lettres, puis des coulures qui pendent de leur bord bas */
function baveux(x, al, txt, cy, taille, max, bave) {
  const [c, t] = toile(L, taille * 3); t.lineJoin = 'round'; t.textBaseline = 'alphabetic'; t.save(); t.translate(L / 2, taille * 1.2); t.scale(1, 1.22);
  t.font = `bold ${taille}px ${SERIF}`; const w = t.measureText(txt).width; if (w > max) t.font = `bold ${Math.floor(taille * max / w)}px ${SERIF}`; t.textAlign = 'center'; t.fillStyle = '#fff'; t.strokeStyle = '#fff'; t.lineWidth = taille * .05; t.strokeText(txt, 0, 0); t.fillText(txt, 0, 0); t.restore();
  const d = t.getImageData(0, 0, L, c.height).data, bas = [];
  for (let px = 0; px < L; px += 7) for (let py = c.height - 2; py > 0; py--) if (d[(py * L + px) * 4 + 3] > 200) { bas.push([px, py]); break; }
  t.lineCap = 'round'; for (let i = 0; i < bas.length; i++) if (al() < bave) { const [px, py] = bas[i], long = taille * (.08 + al() * al() * .55), r = taille * (.028 + al() * .025); t.lineWidth = r * 1.5; t.beginPath(); t.moveTo(px, py - 6); t.lineTo(px, py + long); t.stroke(); t.beginPath(); t.arc(px, py + long, r * 1.15, 0, 7); t.fill(); }
  const teinte = (coul) => { const [c2, u] = toile(L, c.height); u.drawImage(c, 0, 0); u.globalCompositeOperation = 'source-in'; u.fillStyle = coul; u.fillRect(0, 0, L, c.height); return c2; };
  const y0 = cy - taille * 1.2, ombre = teinte('#14040a'), bord = teinte('#fbeed0');
  x.drawImage(ombre, 9, y0 + 14); for (let a = 0; a < 6.28; a += .52) x.drawImage(bord, Math.cos(a) * 7, y0 + Math.sin(a) * 7);
  const [c3, u] = toile(L, c.height); u.drawImage(c, 0, 0); u.globalCompositeOperation = 'source-in'; const g = u.createLinearGradient(0, taille * .3, 0, taille * 1.6); g.addColorStop(0, '#ff5a6e'); g.addColorStop(.55, '#d3113f'); g.addColorStop(1, '#8a0428'); u.fillStyle = g; u.fillRect(0, 0, L, c.height);
  u.globalCompositeOperation = 'source-atop'; u.fillStyle = '#ffffff55'; for (let i = 0; i < 90; i++) { u.beginPath(); u.ellipse(al() * L, taille * (.25 + al() * .55), 3 + al() * 9, 2 + al() * 3, -.4, 0, 7); u.fill(); }
  x.drawImage(c3, 0, y0);
}

/* ── LE MONSTRE DE L'AFFICHE ──
   Toujours une masse large et bombée, dessinée ici (jamais la silhouette prise dans la partie : deux bras dressés y devenaient
   équivoques, et l'affiche se regarde en famille). La partie choisit sa forme (graine) et ce qu'il avale.
   Contour = un profil h(x) : il ne peut ni se dresser ni s'étrangler ; il est en plus contrôlé par BL.afficheForme. */
BL.afficheForme = function (haut) {
  /* haut : hauteurs du profil, un échantillon par pixel de large, pied à 0 */
  const n = haut.length, H = Math.max(...haut); let aire = 0; for (const h of haut) aire += h;
  const env = []; for (let x = 0; x < n; x++) { const p = [x, haut[x]]; while (env.length > 1) { const u = env[env.length - 2], v = env[env.length - 1]; if ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]) >= 0) env.pop(); else break; } env.push(p); }
  let convexe = 0; for (let i = 1; i < env.length; i++) convexe += (env[i][0] - env[i - 1][0]) * (env[i][1] + env[i - 1][1]) / 2;
  let lobe = 0; for (let niveau = 0; niveau < H; niveau += 4) for (let x = 0; x < n; x++) if (haut[x] > niveau) { let fin = x, pic = 0; while (fin < n && haut[fin] > niveau) pic = Math.max(pic, haut[fin++]); if (pic - niveau > H * .08) lobe = Math.max(lobe, (pic - niveau) / (fin - x)); x = fin; }
  const r = { large: n / H, plein: aire / convexe, lobe }; r.bon = r.large >= 1.3 && r.plein >= .78 && r.lobe <= .6; return r;
};
function profil(al) {
  for (let essai = 0; ; essai++) {
    const W = Math.round(820 + al() * 120), H = 390 + al() * 80, k = essai > 20 ? 0 : 1, gauche = 2 + al() * .7, plat = .5 + al() * .14, centre = (al() - .5) * .22;
    const bosses = []; for (let i = 0, nb = 3 + (al() * 3 | 0); i < nb; i++) bosses.push([-.72 + 1.44 * (i + .2 + al() * .6) / nb, (18 + al() * 38) * k, .08 + al() * .07]);
    const haut = []; for (let x = 0; x < W; x++) { const u = x / (W - 1) * 2 - 1, v = (u - centre) / (1 + (u > centre ? -centre : centre)); let h = H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), gauche)), plat); for (const [c, amp, l] of bosses) h += amp * Math.exp(-((u - c) * (u - c)) / (l * l)); h += 34 * Math.sqrt(Math.max(0, 1 - u * u)); haut.push(h); }
    const forme = BL.afficheForme(haut); if (forme.bon || essai > 40) return { W, haut, H: Math.max(...haut), forme, bosses };
  }
}
/* ce qu'il avale, dessiné autour de (0, 0) */
function avale(t, quoi) {
  const encre = '#2a0a1a'; t.lineCap = 'round'; t.lineJoin = 'round';
  const trait = (w, co, pts) => { t.strokeStyle = co; t.lineWidth = w; t.beginPath(); pts.forEach((p, i) => (i ? t.lineTo(p[0], p[1]) : t.moveTo(p[0], p[1]))); t.stroke(); };
  const rond = (x, y, r, co, bw, bc) => { t.beginPath(); t.arc(x, y, r, 0, 7); if (co) { t.fillStyle = co; t.fill(); } if (bw) { t.strokeStyle = bc || encre; t.lineWidth = bw; t.stroke(); } };
  if (quoi === 'cuillere') { t.rotate(-1.05); trait(30, encre, [[0, 0], [0, 150]]); trait(20, '#d4dcec', [[0, 0], [0, 150]]); t.fillStyle = '#e8ecf8'; t.strokeStyle = encre; t.lineWidth = 6; t.beginPath(); t.ellipse(0, -52, 54, 74, 0, 0, 7); t.fill(); t.stroke(); t.fillStyle = '#fff'; t.beginPath(); t.ellipse(-16, -70, 17, 32, .3, 0, 7); t.fill(); }
  else if (quoi === 'velo') { t.rotate(-.25); for (const x of [-82, 82]) { rond(x, 20, 58, null, 13); rond(x, 20, 58, null, 6, '#cfd6e6'); for (let a = 0; a < 6.28; a += .78) trait(2, '#cfd6e6', [[x, 20], [x + Math.cos(a) * 54, 20 + Math.sin(a) * 54]]); } trait(16, encre, [[-82, 20], [-30, -48], [48, -48], [0, 22], [-82, 20]]); trait(8, '#3ac0a0', [[-82, 20], [-30, -48], [48, -48], [0, 22], [-82, 20]]); trait(10, encre, [[-30, -48], [-40, -74]]); trait(13, encre, [[-56, -76], [-26, -74]]); trait(10, encre, [[82, 20], [48, -48], [40, -82], [68, -88]]); }
  else if (quoi === 'enseigne') { t.rotate(-.18); t.fillStyle = '#f0d9a0'; t.strokeStyle = encre; t.lineWidth = 9; t.fillRect(-135, -52, 270, 104); t.strokeRect(-135, -52, 270, 104); t.strokeStyle = '#a8202c'; t.lineWidth = 4; t.strokeRect(-122, -40, 244, 80); t.fillStyle = '#a8202c'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.font = `bold 62px ${SERIF}`; t.fillText('GRUAU', 0, -8); t.font = `bold 24px ${SERIF}`; t.fillText('BISCUITS', 0, 29); }
  else { rond(0, 0, 100, '#d9a23c', 8); rond(0, 0, 80, '#fbf3df', 5); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; trait(i % 3 ? 5 : 9, encre, [[Math.cos(a) * 60, Math.sin(a) * 60], [Math.cos(a) * 70, Math.sin(a) * 70]]); } trait(10, encre, [[0, 0], [-30, -30]]); trait(7, encre, [[0, 0], [8, -58]]); rond(0, 0, 9, encre); t.fillStyle = '#a8202c'; t.textAlign = 'center'; t.font = `bold 24px ${SERIF}`; t.fillText('GRUAU', 0, 38); }
}
/* la gelée : derrière les toits le corps, devant eux les coulures */
function monstre(al, quoi, l, h, sol) {
  const [c, t] = toile(l, h), [dv, td] = toile(l, h), P = profil(al), cx = l / 2, pied = sol + 110, x0 = cx - P.W / 2;
  const contour = (q) => { q.beginPath(); q.moveTo(x0, pied); P.haut.forEach((v, x) => q.lineTo(x0 + x, pied - v)); q.lineTo(x0 + P.W, pied); q.closePath(); };
  const tache = (q, x, y, rx, ry, a, co) => { q.fillStyle = co; q.beginPath(); q.ellipse(x, y, rx, ry, a, 0, 7); q.fill(); };
  const sommet = pied - P.H, g = t.createLinearGradient(0, sommet, 0, pied); g.addColorStop(0, '#ff3d78'); g.addColorStop(.45, '#d4104e'); g.addColorStop(.75, '#e8225c'); g.addColorStop(1, '#ff8a70'); contour(t); t.fillStyle = g; t.fill();
  t.save(); contour(t); t.clip();
  /* l'épaisseur plus sombre, les choses déjà dedans, les bulles */
  let r = t.createRadialGradient(cx, pied - P.H * .42, 30, cx, pied - P.H * .42, P.W * .4); r.addColorStop(0, 'rgba(110,0,40,.55)'); r.addColorStop(1, 'rgba(110,0,40,0)'); t.fillStyle = r; t.fillRect(0, 0, l, h);
  for (const [q, dx, dy, k] of [['cuillere', -.3, .52, .42], ['velo', .3, .5, .46]]) if (q !== quoi) { t.save(); t.translate(cx + dx * P.W, pied - P.H * dy); t.scale(k, k); t.rotate(dx * 2); t.globalAlpha = .3; avale(t, q); t.restore(); }
  for (let i = 0; i < 34; i++) { const x = x0 + al() * P.W, y = sommet + al() * P.H, rr = 3 + al() * al() * 15; t.strokeStyle = 'rgba(255,200,220,.55)'; t.lineWidth = 2.5; t.beginPath(); t.arc(x, y, rr, 0, 7); t.stroke(); tache(t, x - rr * .35, y - rr * .35, rr * .28, rr * .22, -.6, 'rgba(255,255,255,.85)'); }
  /* deux gros yeux et une grande gueule de dessin animé : c’est un monstre, sans équivoque */
  const my = pied - P.H * .5, mw = 190, mh = 150, encre = '#3a0418';
  const gueule = () => { t.beginPath(); t.moveTo(cx - mw, my); t.quadraticCurveTo(cx, my + 22, cx + mw, my); t.bezierCurveTo(cx + mw * .9, my + mh, cx - mw * .9, my + mh, cx - mw, my); t.closePath(); };
  gueule(); t.fillStyle = encre; t.fill(); t.save(); gueule(); t.clip(); t.translate(cx, my + 66); t.scale(.62, .62); avale(t, quoi); t.restore();
  t.fillStyle = '#fbf6ea'; t.strokeStyle = encre; t.lineWidth = 4; for (const dx of [-118, -66, 78, 126]) { const y = my + 11 * (1 - (dx / mw) * (dx / mw)) - 3; t.beginPath(); t.rect(cx + dx - 18, y, 36, 30); t.fill(); t.stroke(); }
  gueule(); t.strokeStyle = encre; t.lineWidth = 9; t.stroke();
  for (const c2 of [-1, 1]) { const x = cx + c2 * 92, y = my - 72; tache(t, x, y, 52, 56, 0, encre); tache(t, x, y, 45, 49, 0, '#fffaf0'); tache(t, x - c2 * 6, y + 10, 21, 23, 0, encre); tache(t, x - c2 * 6 - 8, y + 1, 7, 8, 0, '#fff'); t.strokeStyle = encre; t.lineWidth = 13; t.beginPath(); t.moveTo(x - c2 * 46, y - 56); t.lineTo(x + c2 * 40, y - 76); t.stroke(); }
  /* le bord traversé par le couchant */
  t.strokeStyle = 'rgba(255,170,140,.5)'; t.lineWidth = 44; t.filter = 'blur(12px)'; contour(t); t.stroke(); t.filter = 'none';
  t.strokeStyle = 'rgba(255,215,230,.95)'; t.lineWidth = 9; contour(t); t.stroke();
  /* les reflets blancs */
  t.lineCap = 'round'; t.strokeStyle = 'rgba(255,255,255,.85)'; t.lineWidth = 17; t.beginPath(); for (let x = Math.round(P.W * .12); x < P.W * .36; x += 6) { const y = pied - P.haut[x] + 34; if (x === Math.round(P.W * .12)) t.moveTo(x0 + x, y); else t.lineTo(x0 + x, y); } t.stroke();
  for (const [u] of P.bosses) { const x = Math.round((u + 1) / 2 * (P.W - 1)); if (x < 60 || x > P.W - 60) continue; tache(t, x0 + x - 14, pied - P.haut[x] + 34, 24, 11, -.4, 'rgba(255,255,255,.95)'); tache(t, x0 + x + 22, pied - P.haut[x] + 26, 6, 5, 0, '#fff'); }
  t.restore();
  /* les coulures sur les toits : courtes, inégales */
  for (let i = 0, n = 7; i < n; i++) { const x = cx - P.W * .42 + P.W * .84 * (i + al() * .7) / n, y = sol - 26 + al() * 26, w = 20 + al() * 18, long = 26 + al() * 62;
    const gg = td.createLinearGradient(0, y - 30, 0, y + long + w); gg.addColorStop(0, 'rgba(232,34,92,0)'); gg.addColorStop(.3, 'rgba(232,34,92,.92)'); gg.addColorStop(1, '#ff5a80'); td.fillStyle = gg;
    td.beginPath(); td.moveTo(x - w * 1.5, y - 30); td.quadraticCurveTo(x - w * .4, y - 4, x - w * .32, y + long * .6); td.bezierCurveTo(x - w * .7, y + long + w * .8, x + w * .7, y + long + w * .8, x + w * .32, y + long * .6); td.quadraticCurveTo(x + w * .4, y - 4, x + w * 1.5, y - 30); td.fill(); tache(td, x - w * .2, y + long, w * .12, w * .2, .2, 'rgba(255,255,255,.95)'); }
  return { corps: c, coulures: dv, forme: P.forme };
}
/* un habitant : 0 le garde champêtre, 1 Mme Pichon, 2 M. Falot, chef de gare. Pieds en (0, 0), bras en l'air. */
function habitant(t, qui) {
  const habit = ['#2c4ea0', '#c23a4a', '#2a6e50'][qui], clair = ['#5a7cd0', '#ee6c74', '#4c9c74'][qui], peau = '#f6c49c', encre = '#1c0f18';
  t.lineCap = 'round'; t.lineJoin = 'round';
  const trait = (w, co, pts) => { t.strokeStyle = co; t.lineWidth = w; t.beginPath(); pts.forEach((p, i) => (i ? t.lineTo(p[0], p[1]) : t.moveTo(p[0], p[1]))); t.stroke(); };
  const rond = (x, y, rx, ry, co, bord = 2.2, a = 0) => { t.fillStyle = co; t.beginPath(); t.ellipse(x, y, rx, ry, a, 0, 7); t.fill(); if (bord) { t.strokeStyle = encre; t.lineWidth = bord; t.stroke(); } };
  const forme = (co, pts) => { t.fillStyle = co; t.strokeStyle = encre; t.lineWidth = 2.2; t.beginPath(); pts.forEach((p, i) => (i ? t.lineTo(p[0], p[1]) : t.moveTo(p[0], p[1]))); t.closePath(); t.fill(); t.stroke(); };
  rond(0, 3, 24, 5, 'rgba(10,2,16,.5)', 0);
  /* jambes et souliers */
  for (const s of [-1, 1]) { trait(11, encre, [[s * 7, -26], [s * 10, -3]]); trait(7, qui === 1 ? '#e8d4c0' : '#3a3050', [[s * 7, -26], [s * 10, -3]]); rond(s * 13, -1, 7.5, 4, '#2a1a20'); }
  /* bras levés : manche, puis main ouverte */
  for (const s of [-1, 1]) { const pts = [[s * 9, -50], [s * 22, -60], [s * 24, -79]]; trait(12, encre, pts); trait(8, habit, pts); trait(3, clair, [[s * 10, -52], [s * 21, -61]]); rond(s * 24.5, -85, 5.5, 6, peau); for (const u of [-1, 0, 1]) { trait(4.2, encre, [[s * 24.5 + u * 3, -88], [s * 24.5 + u * 5.5, -94]]); trait(2.2, peau, [[s * 24.5 + u * 3, -88], [s * 24.5 + u * 5.5, -94]]); } }
  /* le corps : veste, ou robe */
  if (qui === 1) { forme(habit, [[-10, -55], [10, -55], [19, -19], [-19, -19]]); forme('#f4ead8', [[-6, -41], [6, -41], [10, -21], [-10, -21]]); for (const [x, y] of [[-12, -28], [13, -34], [11, -46], [-9, -48]]) rond(x, y, 1.6, 1.6, '#ffe6c8', 0); }
  else { forme(habit, [[-11, -55], [11, -55], [14, -23], [-14, -23]]); trait(1.8, encre, [[0, -54], [0, -25]]); for (const y of [-47, -39, -31]) rond(4, y, 1.8, 1.8, '#ffd45c', 0); trait(5, '#3a2020', [[-13, -28], [13, -28]]); rond(0, -28, 3.4, 3, '#ffd45c', 1.4); }
  trait(3, clair, [[-9, -51], [-12, -32]]);
  /* la tête */
  rond(-13.5, -68, 3.4, 4, peau); rond(13.5, -68, 3.4, 4, peau); rond(0, -68, 13.5, 14, peau);
  for (const s of [-1, 1]) { rond(s * 5.2, -72, 3.9, 4.4, '#fffaf0', 1.4); rond(s * 5.2, -73.4, 1.7, 2, encre, 0); trait(1.8, encre, [[s * 2, -79 - (qui === 1 ? 1 : 0)], [s * 8.5, -77.5]]); rond(s * 9.5, -65, 3, 2, 'rgba(232,90,90,.55)', 0); }
  rond(0, -59, 4.2, 5.2, '#5a1420', 1.6); rond(0, -56.5, 2.4, 1.6, '#e06a70', 0); rond(0, -66.5, 2.8, 2.4, '#ee9c80', 1.2);
  if (qui === 0) { trait(3.6, '#4a2c1c', [[-9, -61], [-3, -64], [0, -63], [3, -64], [9, -61]]); forme('#22366c', [[-12, -79], [-11, -94], [11, -94], [12, -79]]); trait(3, '#c8342c', [[-10.5, -84], [10.5, -84]]); forme(encre, [[-15, -79], [15, -79], [11, -75.5], [-11, -75.5]]); rond(0, -89, 2.6, 2.6, '#ffd45c', 1.2); }
  else if (qui === 1) { rond(0, -87, 9, 7.5, '#a8a0b0'); forme('#a8a0b0', [[-14, -70], [-13, -80], [-6, -84], [6, -84], [13, -80], [14, -70], [9, -79], [0, -81], [-9, -79]]); trait(2, '#d8d0dc', [[-5, -90], [3, -91]]); rond(7, -87, 3, 3, '#f3c84a', 1.2); }
  else { forme('#b8242c', [[-12.5, -79], [-11, -93], [11, -93], [12.5, -79]]); trait(3, '#ffd45c', [[-12, -82], [12, -82]]); forme(encre, [[-15, -79], [15, -79], [10, -76], [-10, -76]]); trait(2.6, '#6a3c20', [[-8, -62], [-3, -63.5], [0, -62.5]]); trait(2.6, '#6a3c20', [[8, -62], [3, -63.5], [0, -62.5]]); trait(1.4, '#ffd45c', [[-6, -53], [8, -40]]); rond(9, -39, 4, 3, '#f3c84a', 1.2); }
}
/* le tableau : un ciel de cinéma, la bête entière au-dessus des toits, trois habitants minuscules qui lèvent les bras.
   Trois toiles : le tableau à peindre, la gelée nette (percée par les toits) et les habitants, posés après la peinture. */
function composer(al, al2, quoi, l, h) {
  const [c, t] = toile(l, h), [dv, td] = toile(l, h), [gl, tg] = toile(l, h), [hb, th] = toile(l, h), X = 46;
  const g = t.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#150a2c'); g.addColorStop(.42, '#3a2472'); g.addColorStop(.62, '#e0784a'); g.addColorStop(.72, '#f6c066'); t.fillStyle = g; t.fillRect(0, 0, l, h);
  for (let i = 0; i < 90; i++) { t.fillStyle = 'rgba(255,240,200,' + (.3 + al() * .6) + ')'; t.fillRect(al() * l, al() * h * .4, 2 + al() * 3, 2 + al() * 3); }
  const cx = l / 2, sol = 1070 - X;
  t.fillStyle = 'rgba(255,224,150,.16)'; for (let i = 0; i < 11; i++) { const a = -Math.PI + i * .3; t.beginPath(); t.moveTo(cx, sol); t.arc(cx, sol, h, a, a + .13); t.fill(); }
  const bete = monstre(al2, quoi, l, h, sol); t.save(); t.shadowColor = 'rgba(255,70,140,.85)'; t.shadowBlur = 46; t.drawImage(bete.corps, 0, 0); t.restore(); tg.drawImage(bete.corps, 0, 0);
  /* les toits : deux rangs, des fenêtres allumées */
  for (const [base, haut, coul, toit, pas] of [[sol + 96, 92, '#2c1c44', '#541c38', 118], [sol + 190, 70, '#1a1030', '#32142c', 146]]) for (let x = -20 - al() * 40; x < l; ) {
    const w = pas * (.7 + al() * .6), y = base - haut * (.55 + al() * .6); td.fillStyle = coul; td.fillRect(x, y, w - 5, h - y); td.fillStyle = toit; td.beginPath(); td.moveTo(x - 8, y + 2); td.lineTo(x + w / 2 - 2, y - 26 - al() * 26); td.lineTo(x + w + 3, y + 2); td.fill(); td.fillRect(x + w * .66, y - 34, 13, 26);
    for (let u = x + 14; u < x + w - 26; u += 30) for (let v = y + 14; v < y + 60; v += 34) if (al() < .6) { td.fillStyle = al() < .5 ? '#ffd27a' : '#ffe9b0'; td.fillRect(u, v, 14, 19); } x += w; }
  /* la rue */
  td.fillStyle = '#4a3050'; td.fillRect(0, sol + 160, l, h); for (let i = 0; i < 260; i++) { td.fillStyle = al() < .5 ? '#6a4668' : '#34203c'; td.beginPath(); td.ellipse(al() * l, sol + 172 + al() * 200, 9 + al() * 9, 4 + al() * 4, 0, 0, 7); td.fill(); }
  t.drawImage(dv, 0, 0); tg.globalCompositeOperation = 'destination-out'; tg.drawImage(dv, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.drawImage(bete.coulures, 0, 0); t.drawImage(bete.coulures, 0, 0);
  /* eux, les bras en l'air : un liseré crème les détache de la nuit */
  const [seuls, ts] = toile(l, h); [150, 318, 700].forEach((x, i) => { ts.save(); ts.translate(x, sol + 186); const k = [1.55, 1.42, 1.48][i]; ts.scale(k, k); ts.rotate([-.05, .06, .04][i]); habitant(ts, i); ts.restore(); });
  th.drawImage(seuls, 0, 0); th.globalCompositeOperation = 'source-in'; th.fillStyle = '#fbeed0'; th.fillRect(0, 0, l, h); th.globalCompositeOperation = 'source-over'; const [lis, tl] = toile(l, h); for (let a = 0; a < 6.28; a += .52) tl.drawImage(hb, Math.cos(a) * 4, Math.sin(a) * 4); th.clearRect(0, 0, l, h); th.drawImage(lis, 0, 0); th.drawImage(seuls, 0, 0);
  return { c, gl, hb, forme: bete.forme };
}
/* la peinture : des touches qui prennent la couleur du tableau, orientées selon ses bords */
function peindre(x, al, al2, quoi, X, Y, l, h) {
  const { c, gl, hb, forme } = composer(al, al2, quoi, l, h), t = c.getContext('2d');
  const d = t.getImageData(0, 0, l, h).data, lum = (i) => d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1;
  x.save(); x.beginPath(); x.rect(X, Y, l, h); x.clip(); x.drawImage(c, X, Y); x.lineCap = 'round';
  for (const [n, long, larg, a] of [[5200, 22, 9, .55], [8000, 9, 3.5, .4]]) for (let i = 0; i < n; i++) {
    const px = 3 + (al() * (l - 6) | 0), py = 3 + (al() * (h - 6) | 0), k = (py * l + px) * 4, gx = lum(k + 8) - lum(k - 8), gy = lum(k + l * 8) - lum(k - l * 8), ang = Math.abs(gx) + Math.abs(gy) > 14 ? Math.atan2(gy, gx) + 1.5708 : -.7 + al() * .5, e = (al() - .5) * 24;
    x.strokeStyle = `rgba(${d[k] + e | 0},${d[k + 1] + e | 0},${d[k + 2] + e | 0},${a})`; x.lineWidth = larg * (.6 + al() * .7); x.beginPath(); x.moveTo(X + px - Math.cos(ang) * long / 2, Y + py - Math.sin(ang) * long / 2); x.lineTo(X + px + Math.cos(ang) * long / 2, Y + py + Math.sin(ang) * long / 2); x.stroke(); }
  x.globalAlpha = .5; x.drawImage(c, X, Y); x.globalAlpha = .9; x.drawImage(gl, X, Y); x.globalAlpha = 1;
  for (const [y0, y1, a] of [[Y, Y + 330, .75], [Y + h, Y + h - 290, .94]]) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(16,6,22,${a})`); g.addColorStop(1, 'rgba(16,6,22,0)'); x.fillStyle = g; x.fillRect(X, Math.min(y0, y1), l, Math.abs(y1 - y0)); }
  x.drawImage(hb, X, Y);
  x.restore(); return forme;
}

BL.affiche = function (image, o = {}) {
  const [c, x] = toile(L, H), al = hasard(1962), X = 46, l = L - 92, h = H - 92;
  x.fillStyle = '#efe0bc'; x.fillRect(0, 0, L, H);
  const graine = (o.graine === undefined ? 7 : o.graine) | 0, quoi = o.objet || ['horloge', 'cuillere', 'enseigne', 'velo'][Math.abs(graine) % 4];
  c.forme = peindre(x, al, hasard(graine * 7919 + 13), quoi, X, X, l, h);
  /* le liseré : un bord peint à la main */
  x.strokeStyle = '#efe0bc'; x.lineCap = 'round'; for (const [x0, y0, x1, y1] of [[X, X, L - X, X], [L - X, X, L - X, H - X], [L - X, H - X, X, H - X], [X, H - X, X, X]]) for (let i = 0; i < 46; i++) { const u = i / 46, v = (i + 1.3) / 46; x.lineWidth = 6 + al() * 13; x.beginPath(); x.moveTo(x0 + (x1 - x0) * u + (al() - .5) * 5, y0 + (y1 - y0) * u + (al() - .5) * 5); x.lineTo(x0 + (x1 - x0) * v + (al() - .5) * 5, y0 + (y1 - y0) * v + (al() - .5) * 5); x.stroke(); }
  x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.strokeStyle = '#14040a'; x.lineWidth = 7; x.fillStyle = '#ffd98a';
  ligne(x, 'LES FILMS DU CYTOPLASME PRÉSENTENT', L / 2, 106, 30, 860)();
  baveux(x, al, 'PANIQUE', 262, 150, 840, .14);
  x.fillStyle = '#fbeed0'; ligne(x, 'À', L / 2, 338, 42, 300, 'italic bold')();
  baveux(x, al, 'SAINT-FLOCON', 428, 104, 900, .09);
  baveux(x, al, 'SUR-LAIT', 524, 80, 660, .08);
  x.fillStyle = '#fbeed0'; x.lineWidth = 9; x.save(); x.translate(L / 2, 1308); x.rotate(-.035); ligne(x, '« ' + (o.accroche || 'Gardez vos cuillères.') + ' »', 0, 0, 62, 900, 'italic bold')(); x.restore();
  x.fillStyle = '#ffd98a'; x.lineWidth = 6; ligne(x, o.degats || 'Il a payé sa place.', L / 2, 1356, 30, 880, 'italic')();
  x.fillStyle = '#fbeed0'; ligne(x, 'avec LE BLOB · LA CUILLÈRE' + (o.noms && o.noms.length ? ' · ' + o.noms.join(' · ').toUpperCase() : ''), L / 2, 1401, 27, 900)();
  ligne(x, 'Aucun habitant n’a été digéré · Sel fourni par Au Bon Cornichon', L / 2, 1436, 22, 900, 'italic')();
  ligne(x, 'VISA DE SEL Nº 1962', L / 2, 1467, 19, 600)();
  /* la mention gagnée, en tampon */
  const der = o.mentions && o.mentions[o.mentions.length - 1], mention = { Gourmet: 'Gourmande', Poli: 'Polie', Municipal: 'Municipale' }[der] || der || 'Collante';
  x.save(); x.translate(900, 1092); x.rotate(.2); x.fillStyle = '#f3c84a'; x.strokeStyle = '#5a1420'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, r = i % 2 ? 108 : 126; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#5a1420'; x.textAlign = 'center'; x.font = `italic 30px ${SERIF}`; x.fillText('Mention', 0, -14); x.font = `bold 40px ${SERIF}`; x.font = `bold ${Math.floor(40 * Math.min(1, 196 / x.measureText('PRÉFECTORAL').width))}px ${SERIF}`; x.fillText(mention.toUpperCase(), 0, 34); x.restore();
  /* le grain du papier */
  for (let i = 0; i < 9000; i++) { x.fillStyle = al() < .5 ? 'rgba(255,240,210,.09)' : 'rgba(20,8,20,.1)'; x.fillRect(al() * L, al() * H, 1 + al() * 2.5, 1 + al() * 2.5); }
  return c;
};
BL.afficheGarder = (c) => { const nom = 'panique-a-saint-flocon.png'; return R.SOCLE && R.SOCLE.exporter ? R.SOCLE.exporter(c, nom, 'image/png') : Promise.resolve(false); };
})(typeof window !== 'undefined' ? window : globalThis);

/* Le Blob · l'affiche : 1080 × 1530, peinte sur toile à partir d'une image de la partie.
   BL.affiche(image|null, { cran, mentions, degats, accroche, noms, couleur }) → canvas · BL.afficheGarder(canvas) → Promise */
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

/* le tableau : un ciel de cinéma, la bête entière au-dessus des toits, trois habitants minuscules qui lèvent les bras */
function composer(blob, al, l, h) {
  const [c, t] = toile(l, h), X = 46;
  const g = t.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#150a2c'); g.addColorStop(.42, '#3a2472'); g.addColorStop(.62, '#e0784a'); g.addColorStop(.72, '#f6c066'); t.fillStyle = g; t.fillRect(0, 0, l, h);
  for (let i = 0; i < 90; i++) { t.fillStyle = 'rgba(255,240,200,' + (.3 + al() * .6) + ')'; t.fillRect(al() * l, al() * h * .4, 2 + al() * 3, 2 + al() * 3); }
  const cx = l / 2, sol = 1070 - X;
  t.fillStyle = 'rgba(255,224,150,.16)'; for (let i = 0; i < 11; i++) { const a = -Math.PI + i * .3; t.beginPath(); t.moveTo(cx, sol); t.arc(cx, sol, h, a, a + .13); t.fill(); }
  if (blob) { const k = Math.min(930 / blob.width, 560 / blob.height), bl = blob.width * k, bh = blob.height * k; t.save(); t.shadowColor = 'rgba(20,4,30,.8)'; t.shadowBlur = 36; t.drawImage(blob, cx - bl / 2, sol - bh + 62, bl, bh); t.restore(); }
  /* les toits : deux rangs, des fenêtres allumées */
  for (const [base, haut, coul, toit, pas] of [[sol + 96, 92, '#2c1c44', '#541c38', 118], [sol + 190, 70, '#1a1030', '#32142c', 146]]) for (let x = -20 - al() * 40; x < l; ) {
    const w = pas * (.7 + al() * .6), y = base - haut * (.55 + al() * .6); t.fillStyle = coul; t.fillRect(x, y, w - 5, h - y); t.fillStyle = toit; t.beginPath(); t.moveTo(x - 8, y + 2); t.lineTo(x + w / 2 - 2, y - 26 - al() * 26); t.lineTo(x + w + 3, y + 2); t.fill(); t.fillRect(x + w * .66, y - 34, 13, 26);
    for (let u = x + 14; u < x + w - 26; u += 30) for (let v = y + 14; v < y + 60; v += 34) if (al() < .6) { t.fillStyle = al() < .5 ? '#ffd27a' : '#ffe9b0'; t.fillRect(u, v, 14, 19); } x += w; }
  /* la rue, et eux, les bras en l'air */
  t.fillStyle = '#4a3050'; t.fillRect(0, sol + 160, l, h); for (let i = 0; i < 260; i++) { t.fillStyle = al() < .5 ? '#6a4668' : '#34203c'; t.beginPath(); t.ellipse(al() * l, sol + 172 + al() * 200, 9 + al() * 9, 4 + al() * 4, 0, 0, 7); t.fill(); }
  for (const [x, k, habit] of [[150, 1, '#2c4ea0'], [262, .84, '#c83c48'], [700, .92, '#2c6c50']]) {
    const y = sol + 176; t.save(); t.translate(x, y); t.scale(k * 1.25, k * 1.25); t.lineCap = 'round'; t.lineJoin = 'round';
    const trait = (w, co, pts) => { t.strokeStyle = co; t.lineWidth = w; t.beginPath(); pts.forEach((p, i) => (i ? t.lineTo(p[0], p[1]) : t.moveTo(p[0], p[1]))); t.stroke(); };
    for (const [e, co, co2] of [[8, '#fbeed0', '#fbeed0'], [0, habit, '#f6c9a0']]) { trait(8 + e, e ? co : '#241820', [[-7, -26], [-10, 0]]); trait(8 + e, e ? co : '#241820', [[7, -26], [10, 0]]); trait(20 + e, co, [[0, -48], [0, -28]]); trait(7 + e, co, [[-7, -46], [-22, -62], [-25, -82]]); trait(7 + e, co, [[7, -46], [22, -62], [25, -82]]); t.fillStyle = co2; t.beginPath(); t.arc(0, -64, 11 + e / 2, 0, 7); t.fill(); }
    t.fillStyle = '#241820'; t.fillRect(-13, -79, 26, 5); t.fillRect(-8, -91, 16, 13); t.beginPath(); t.arc(0, -60, 3.5, 0, 7); t.fill(); t.restore(); }
  return c;
}
/* la peinture : des touches qui prennent la couleur du tableau, orientées selon ses bords */
function peindre(x, image, al, X, Y, l, h) {
  const c = composer(image, al, l, h), t = c.getContext('2d');
  const d = t.getImageData(0, 0, l, h).data, lum = (i) => d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1;
  x.save(); x.beginPath(); x.rect(X, Y, l, h); x.clip(); x.drawImage(c, X, Y); x.lineCap = 'round';
  for (const [n, long, larg, a] of [[5200, 22, 9, .55], [8000, 9, 3.5, .4]]) for (let i = 0; i < n; i++) {
    const px = 3 + (al() * (l - 6) | 0), py = 3 + (al() * (h - 6) | 0), k = (py * l + px) * 4, gx = lum(k + 8) - lum(k - 8), gy = lum(k + l * 8) - lum(k - l * 8), ang = Math.abs(gx) + Math.abs(gy) > 14 ? Math.atan2(gy, gx) + 1.5708 : -.7 + al() * .5, e = (al() - .5) * 24;
    x.strokeStyle = `rgba(${d[k] + e | 0},${d[k + 1] + e | 0},${d[k + 2] + e | 0},${a})`; x.lineWidth = larg * (.6 + al() * .7); x.beginPath(); x.moveTo(X + px - Math.cos(ang) * long / 2, Y + py - Math.sin(ang) * long / 2); x.lineTo(X + px + Math.cos(ang) * long / 2, Y + py + Math.sin(ang) * long / 2); x.stroke(); }
  x.globalAlpha = .5; x.drawImage(c, X, Y); x.globalAlpha = 1;
  for (const [y0, y1, a] of [[Y, Y + 330, .75], [Y + h, Y + h - 290, .94]]) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(16,6,22,${a})`); g.addColorStop(1, 'rgba(16,6,22,0)'); x.fillStyle = g; x.fillRect(X, Math.min(y0, y1), l, Math.abs(y1 - y0)); }
  x.restore();
}

BL.affiche = function (image, o = {}) {
  const [c, x] = toile(L, H), al = hasard(1962), X = 46, l = L - 92, h = H - 92;
  x.fillStyle = '#efe0bc'; x.fillRect(0, 0, L, H);
  peindre(x, image, al, X, X, l, h);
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
  const mention = (o.mentions && o.mentions[o.mentions.length - 1]) || 'Collant';
  x.save(); x.translate(892, 1150); x.rotate(.2); x.fillStyle = '#f3c84a'; x.strokeStyle = '#5a1420'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, r = i % 2 ? 108 : 126; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#5a1420'; x.textAlign = 'center'; x.font = `italic 30px ${SERIF}`; x.fillText('Mention', 0, -14); x.font = `bold 40px ${SERIF}`; x.font = `bold ${Math.floor(40 * Math.min(1, 196 / x.measureText('PRÉFECTORAL').width))}px ${SERIF}`; x.fillText(mention.toUpperCase(), 0, 34); x.restore();
  /* le grain du papier */
  for (let i = 0; i < 9000; i++) { x.fillStyle = al() < .5 ? 'rgba(255,240,210,.09)' : 'rgba(20,8,20,.1)'; x.fillRect(al() * L, al() * H, 1 + al() * 2.5, 1 + al() * 2.5); }
  return c;
};
BL.afficheGarder = (c) => { const nom = 'panique-a-saint-flocon.png'; return R.SOCLE && R.SOCLE.exporter ? R.SOCLE.exporter(c, nom, 'image/png') : Promise.resolve(false); };
})(typeof window !== 'undefined' ? window : globalThis);

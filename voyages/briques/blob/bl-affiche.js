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

/* la peinture : des touches qui prennent la couleur de l'image, orientées selon ses bords */
function peindre(x, image, al, X, Y, l, h) {
  const [c, t] = toile(l, h);
  if (image && image.width) { const k = Math.max(l / image.width, h / image.height); t.filter = 'saturate(1.3) contrast(1.12)'; t.drawImage(image, (l - image.width * k) / 2, (h - image.height * k) / 2, image.width * k, image.height * k); t.filter = 'none'; }
  else { const g = t.createRadialGradient(l / 2, h * .62, 40, l / 2, h * .62, h * .8); g.addColorStop(0, '#f25a86'); g.addColorStop(.3, '#c3124a'); g.addColorStop(1, '#1d1238'); t.fillStyle = g; t.fillRect(0, 0, l, h); }
  const d = t.getImageData(0, 0, l, h).data, lum = (i) => d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1;
  x.save(); x.beginPath(); x.rect(X, Y, l, h); x.clip(); x.drawImage(c, X, Y); x.lineCap = 'round';
  for (const [n, long, larg, a] of [[5200, 24, 11, .6], [9000, 11, 4.5, .45]]) for (let i = 0; i < n; i++) {
    const px = 3 + (al() * (l - 6) | 0), py = 3 + (al() * (h - 6) | 0), k = (py * l + px) * 4, gx = lum(k + 8) - lum(k - 8), gy = lum(k + l * 8) - lum(k - l * 8), ang = Math.abs(gx) + Math.abs(gy) > 14 ? Math.atan2(gy, gx) + 1.5708 : -.7 + al() * .5, e = (al() - .5) * 26;
    x.strokeStyle = `rgba(${d[k] + e | 0},${d[k + 1] + e | 0},${d[k + 2] + e | 0},${a})`; x.lineWidth = larg * (.6 + al() * .7); x.beginPath(); x.moveTo(X + px - Math.cos(ang) * long / 2, Y + py - Math.sin(ang) * long / 2); x.lineTo(X + px + Math.cos(ang) * long / 2, Y + py + Math.sin(ang) * long / 2); x.stroke(); }
  x.globalAlpha = .5; x.drawImage(c, X, Y); x.globalAlpha = 1;
  /* des rayons de projecteur et la nuit sur les bords */
  x.globalCompositeOperation = 'screen'; for (let i = 0; i < 7; i++) { const a = -Math.PI + .25 + i * .44; x.fillStyle = 'rgba(255,214,130,.075)'; x.beginPath(); x.moveTo(X + l / 2, Y + h * .75); x.arc(X + l / 2, Y + h * .75, h * 1.2, a, a + .17); x.fill(); }
  x.globalCompositeOperation = 'source-over';
  for (const [y0, y1, a] of [[Y, Y + 400, .9], [Y + h, Y + h - 400, .94]]) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(16,6,22,${a})`); g.addColorStop(1, 'rgba(16,6,22,0)'); x.fillStyle = g; x.fillRect(X, Math.min(y0, y1), l, Math.abs(y1 - y0)); }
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
  baveux(x, al, 'PANIQUE', 300, 164, 860, .16);
  x.fillStyle = '#fbeed0'; ligne(x, 'À', L / 2, 392, 48, 300, 'italic bold')();
  baveux(x, al, 'SAINT-FLOCON', 494, 112, 900, .12);
  baveux(x, al, 'SUR-LAIT', 608, 88, 700, .1);
  x.fillStyle = '#fbeed0'; x.lineWidth = 9; x.save(); x.translate(L / 2, 1246); x.rotate(-.035); ligne(x, '« ' + (o.accroche || 'Gardez vos cuillères.') + ' »', 0, 0, 62, 900, 'italic bold')(); x.restore();
  x.fillStyle = '#ffd98a'; x.lineWidth = 6; ligne(x, o.degats || 'Il a payé sa place.', L / 2, 1308, 34, 880, 'italic')();
  x.fillStyle = '#fbeed0'; ligne(x, 'avec LE BLOB · LA CUILLÈRE' + (o.noms && o.noms.length ? ' · ' + o.noms.join(' · ').toUpperCase() : ''), L / 2, 1372, 30, 900)();
  ligne(x, 'Aucun habitant n’a été digéré · Sel fourni par Au Bon Cornichon', L / 2, 1418, 24, 900, 'italic')();
  ligne(x, 'VISA DE SEL Nº 1962', L / 2, 1458, 22, 600)();
  /* la mention gagnée, en tampon */
  const mention = (o.mentions && o.mentions[o.mentions.length - 1]) || 'Collant';
  x.save(); x.translate(884, 1056); x.rotate(.2); x.fillStyle = '#f3c84a'; x.strokeStyle = '#5a1420'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, r = i % 2 ? 108 : 126; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#5a1420'; x.textAlign = 'center'; x.font = `italic 30px ${SERIF}`; x.fillText('Mention', 0, -14); x.font = `bold 40px ${SERIF}`; const w = x.measureText(mention).width; if (w > 185) x.font = `bold ${Math.floor(40 * 185 / w)}px ${SERIF}`; x.fillText(mention.toUpperCase(), 0, 34); x.restore();
  /* le grain du papier */
  for (let i = 0; i < 9000; i++) { x.fillStyle = al() < .5 ? 'rgba(255,240,210,.09)' : 'rgba(20,8,20,.1)'; x.fillRect(al() * L, al() * H, 1 + al() * 2.5, 1 + al() * 2.5); }
  return c;
};
BL.afficheGarder = (c) => { const nom = 'panique-a-saint-flocon.png'; return R.SOCLE && R.SOCLE.exporter ? R.SOCLE.exporter(c, nom, 'image/png') : Promise.resolve(false); };
})(typeof window !== 'undefined' ? window : globalThis);

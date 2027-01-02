/* Lucarnes · les cartes du manoir, dessinées par code. Une carte = un entier 0..51 : enseigne = n / 13 | 0
   (0 pique, 1 cœur, 2 trèfle, 3 carreau), rang = n % 13 + 1 (1 as … 13 roi).
   Rois : le blaireau horloger. Dames : la dame à la chouette. Valets : l'escargot facteur. Dos : la rosace. */
(function (g) {
  'use strict';
  const LU = g.LU;
  const C = (LU.cartes = { L: 160, H: 224 });
  C.enseigne = (n) => (n / 13) | 0;
  C.rang = (n) => (n % 13) + 1;
  C.rouge = (n) => C.enseigne(n) % 2 === 1;
  C.nomRang = (r) => ({ 1: 'A', 11: 'V', 12: 'D', 13: 'R' }[r] || String(r));
  C.signe = ['♠', '♥', '♣', '♦'];
  const ENCRE = ['#1d2147', '#b8233f', '#15493c', '#c4461b'];
  const ROBE = [['#2d3470', '#e0b45a'], ['#9c2140', '#f1c46b'], ['#1f6b55', '#e9c069'], ['#c05a22', '#f6d488']];

  C.couleur = function (c, e, x, y, t) {   // la forme d'une enseigne, centrée, de hauteur t
    const s = t / 2;
    c.save(); c.translate(x, y); c.fillStyle = ENCRE[e]; c.beginPath();
    if (e === 1) { c.moveTo(0, s); c.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.9, -s * 1.35, 0, -s * 0.5); c.bezierCurveTo(s * 0.9, -s * 1.35, s * 1.5, -s * 0.1, 0, s); }
    else if (e === 3) { c.moveTo(0, -s * 1.05); c.quadraticCurveTo(s * 0.3, -s * 0.35, s * 0.8, 0); c.quadraticCurveTo(s * 0.3, s * 0.35, 0, s * 1.05); c.quadraticCurveTo(-s * 0.3, s * 0.35, -s * 0.8, 0); c.quadraticCurveTo(-s * 0.3, -s * 0.35, 0, -s * 1.05); }
    else if (e === 0) { c.moveTo(0, -s); c.bezierCurveTo(s * 1.5, s * 0.05, s * 0.85, s * 1.05, 0.1 * s, s * 0.4); c.lineTo(s * 0.35, s); c.lineTo(-s * 0.35, s); c.lineTo(-0.1 * s, s * 0.4); c.bezierCurveTo(-s * 0.85, s * 1.05, -s * 1.5, s * 0.05, 0, -s); }
    else { for (const [a, b] of [[0, -s * 0.5], [-s * 0.52, s * 0.18], [s * 0.52, s * 0.18]]) { c.moveTo(a + s * 0.46, b); c.arc(a, b, s * 0.46, 0, 7); } c.moveTo(0, 0); c.lineTo(s * 0.35, s); c.lineTo(-s * 0.35, s); }
    c.fill(); c.restore();
  };

  const rond = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const ovale = (c, x, y, a, b, f, an) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, an || 0, 0, 7); c.fill(); };
  const poly = (c, p, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const trait = (c, p, col, l) => { c.strokeStyle = col; c.lineWidth = l; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const oeil = (c, x, y, r) => { rond(c, x, y, r, '#1b1420'); rond(c, x - r * 0.3, y - r * 0.35, r * 0.35, '#fff'); };

  function couronne(c, x, y, l, or) { poly(c, [x - l, y, x - l, y - l * 0.8, x - l / 2, y - l * 0.35, x, y - l, x + l / 2, y - l * 0.35, x + l, y - l * 0.8, x + l, y], or); rond(c, x, y - l, 3.5, '#fff3c4'); rond(c, x - l, y - l * 0.8, 3, '#fff3c4'); rond(c, x + l, y - l * 0.8, 3, '#fff3c4'); }

  function roi(c, e) {           // le blaireau horloger
    const [robe, or] = ROBE[e];
    poly(c, [38, 206, 52, 140, 108, 140, 122, 206], robe);
    poly(c, [52, 140, 80, 168, 108, 140, 104, 134, 56, 134], '#fbf2e0');
    for (let i = 0; i < 5; i++) rond(c, 58 + i * 11, 142 + 10 * Math.sin(i / 4 * Math.PI), 2, '#2a2430');
    ovale(c, 56, 78, 11, 12, '#231d28'); ovale(c, 104, 78, 11, 12, '#231d28'); ovale(c, 56, 79, 5, 6, '#e9d9cf'); ovale(c, 104, 79, 5, 6, '#e9d9cf');
    ovale(c, 80, 106, 33, 34, '#f4eee2');
    poly(c, [56, 82, 70, 78, 76, 128, 66, 132, 52, 110], '#231d28'); poly(c, [104, 82, 90, 78, 84, 128, 94, 132, 108, 110], '#231d28');
    oeil(c, 66, 103, 4.5); oeil(c, 94, 103, 4.5);
    ovale(c, 80, 127, 10, 7.5, '#1b1420'); rond(c, 77, 124, 2, '#8d8494');
    trait(c, [70, 137, 80, 134, 90, 137], '#6b5a55', 2);
    c.strokeStyle = or; c.lineWidth = 3; c.beginPath(); c.arc(94, 103, 10, 0, 7); c.stroke(); trait(c, [102, 110, 110, 150], or, 1.5);
    couronne(c, 80, 76, 24, or); C.couleur(c, e, 80, 66, 13);
    trait(c, [46, 160, 38, 176], or, 2);
    rond(c, 44, 188, 17, or); rond(c, 44, 188, 13, '#fdf7e6'); rond(c, 44, 169, 4, or);
    trait(c, [44, 188, 44, 179], '#1b1420', 2); trait(c, [44, 188, 51, 191], '#1b1420', 2);
    ovale(c, 60, 196, 8, 7, '#231d28');
  }
  function dame(c, e) {          // la dame à la chouette
    const [robe, or] = ROBE[e];
    ovale(c, 70, 112, 34, 40, e % 2 ? '#3a2233' : '#7a3f24');
    poly(c, [28, 206, 50, 148, 94, 148, 118, 206], robe);
    for (let i = 0; i < 4; i++) C.motif(c, 46 + i * 18, 190, or);
    ovale(c, 72, 146, 22, 8, '#fbf2e0');
    c.fillStyle = '#f7d9c0'; c.fillRect(64, 128, 16, 18);
    ovale(c, 72, 110, 22, 26, '#fbe3cc');
    poly(c, [48, 104, 54, 82, 74, 76, 94, 86, 96, 108, 82, 90, 62, 94], e % 2 ? '#3a2233' : '#7a3f24');
    rond(c, 72, 74, 13, e % 2 ? '#3a2233' : '#7a3f24');
    trait(c, [59, 110, 63, 113, 68, 110], '#3a2233', 2); trait(c, [78, 110, 83, 113, 87, 110], '#3a2233', 2);
    rond(c, 60, 120, 4, 'rgba(220,90,110,.35)'); rond(c, 85, 120, 4, 'rgba(220,90,110,.35)');
    ovale(c, 72, 125, 5, 2.5, '#b8233f'); couronne(c, 72, 72, 13, or);
    // la chouette, sur l'épaule
    ovale(c, 112, 132, 22, 27, '#a8744a'); ovale(c, 112, 140, 13, 17, '#ecd7b0');
    poly(c, [92, 118, 92, 98, 104, 110], '#a8744a'); poly(c, [132, 118, 132, 98, 120, 110], '#a8744a');
    rond(c, 103, 119, 10, '#fdf7e6'); rond(c, 121, 119, 10, '#fdf7e6'); rond(c, 103, 119, 6, or); rond(c, 121, 119, 6, or); oeil(c, 103, 119, 3.5); oeil(c, 121, 119, 3.5);
    poly(c, [108, 126, 116, 126, 112, 134], '#e8892c');
    for (let i = 0; i < 3; i++) trait(c, [104 + i * 6, 142, 107 + i * 6, 146, 110 + i * 6, 142], '#a8744a', 1.5);
    trait(c, [104, 159, 104, 164], '#e8892c', 3); trait(c, [119, 159, 119, 164], '#e8892c', 3);
    C.couleur(c, e, 72, 166, 18);
  }
  function valet(c, e) {         // l'escargot facteur
    const [robe, or] = ROBE[e];
    c.strokeStyle = '#b9d08a'; c.lineCap = 'round'; c.lineWidth = 28; c.beginPath(); c.moveTo(132, 194); c.lineTo(68, 194); c.quadraticCurveTo(48, 192, 52, 130); c.stroke();
    rond(c, 100, 154, 38, robe); c.strokeStyle = or; c.lineWidth = 4; c.beginPath();
    for (let a = 0; a < 15; a += 0.2) { const r = 34 - a * 2.2, x = 100 + Math.cos(a) * r, y = 154 + Math.sin(a) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    ovale(c, 52, 116, 22, 24, '#c8dc98');
    trait(c, [42, 96, 34, 66], '#b9d08a', 7); trait(c, [62, 96, 70, 66], '#b9d08a', 7);
    rond(c, 33, 62, 9, '#fdf7e6'); rond(c, 71, 62, 9, '#fdf7e6'); oeil(c, 34, 63, 4.5); oeil(c, 70, 63, 4.5);
    trait(c, [42, 126, 51, 131, 62, 125], '#4c5c2c', 2.5); rond(c, 38, 119, 4, 'rgba(220,90,110,.4)');
    poly(c, [32, 100, 72, 100, 68, 84, 36, 84], robe); c.fillStyle = or; c.fillRect(32, 97, 42, 5); C.couleur(c, e, 52, 91, 11);
    c.save(); c.translate(48, 166); c.rotate(-0.2); c.fillStyle = '#fdf7e6'; c.fillRect(-19, -12, 38, 25); trait(c, [-19, -12, 0, 3, 19, -12], '#b39a72', 1.5); rond(c, 0, 3, 4, '#b8233f'); c.restore();
  }
  C.motif = (c, x, y, col) => { for (let i = 0; i < 4; i++) ovale(c, x + Math.cos(i * 1.57) * 3.5, y + Math.sin(i * 1.57) * 3.5, 3, 1.6, col, i * 1.57); };

  const PIPS = { 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], 7: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5]],
    8: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5], [0, 0.5]], 9: [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1], [0, 0]],
    10: [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1], [0, -0.66], [0, 0.66]] };

  function fond(c, col, bord) {
    c.beginPath(); c.roundRect(1.5, 1.5, 157, 221, 13); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = bord; c.stroke();
  }
  C.dessinerFace = function (c, n) {
    const e = C.enseigne(n), r = C.rang(n);
    const p = c.createLinearGradient(0, 0, 160, 224); p.addColorStop(0, '#fffaee'); p.addColorStop(1, '#f1e4c8'); fond(c, p, '#7a6348');
    if (r > 10) {
      c.save(); c.beginPath(); c.moveTo(20, 210); c.lineTo(20, 100); c.bezierCurveTo(20, 34, 140, 34, 140, 100); c.lineTo(140, 210); c.closePath();
      const q = c.createLinearGradient(0, 40, 0, 210); q.addColorStop(0, e % 2 ? '#f8d9a4' : '#c3cdf0'); q.addColorStop(1, e % 2 ? '#f3b9a0' : '#9fc4c2');
      c.fillStyle = q; c.fill(); c.clip();
      for (let i = 0; i < 14; i++) C.motif(c, 28 + (i * 47) % 108, 58 + (i * 31) % 140, 'rgba(255,255,255,.75)');
      (r === 13 ? roi : r === 12 ? dame : valet)(c, e);
      c.restore();
      c.lineWidth = 3; c.strokeStyle = ROBE[e][1]; c.beginPath(); c.moveTo(20, 210); c.lineTo(20, 100); c.bezierCurveTo(20, 34, 140, 34, 140, 100); c.lineTo(140, 210); c.closePath(); c.stroke();
    } else if (r === 1) {
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ovale(c, 80 + Math.cos(a) * 46, 124 + Math.sin(a) * 46, 17, 6, i % 2 ? '#e6c27a' : ROBE[e][0], a); }
      rond(c, 80, 124, 42, '#e6c27a'); rond(c, 80, 124, 38, '#fffaee'); C.couleur(c, e, 80, 125, 52);
    } else {
      for (const [a, b] of PIPS[r]) C.couleur(c, e, 80 + a * 34, 128 + b * 66, r > 7 ? 28 : 34);
    }
    // l'index : rang et enseigne sur une seule ligne, lisible quand la carte est recouverte
    c.fillStyle = ENCRE[e]; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = 'bold 42px Georgia, serif';
    c.fillText(C.nomRang(r), 9, 26, 52); C.couleur(c, e, r === 10 ? 76 : 58, 25, 30);
    C.couleur(c, e, 138, 25, 24);
  };
  C.dessinerDos = function (c) {
    fond(c, '#1a1f45', '#e0b45a');
    c.strokeStyle = '#e0b45a'; c.lineWidth = 2; c.strokeRect(11, 11, 138, 202);
    for (let i = 0; i < 40; i++) rond(c, 18 + (i * 53) % 124, 18 + (i * 89) % 188, i % 5 ? 1 : 2, 'rgba(255,240,200,.7)');
    const V = ['#c0364f', '#2f7fa8', '#e09b3a', '#3f8f6a', '#7b4aa0', '#d6603a'];
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ovale(c, 80 + Math.cos(a) * 38, 112 + Math.sin(a) * 38, 20, 9, V[i % 6], a); c.strokeStyle = '#f1cf82'; c.lineWidth = 2; c.beginPath(); c.ellipse(80 + Math.cos(a) * 38, 112 + Math.sin(a) * 38, 20, 9, a, 0, 7); c.stroke(); }
    rond(c, 80, 112, 20, '#f1cf82'); rond(c, 80, 112, 15, '#31386f');
    for (let i = 0; i < 6; i++) rond(c, 80 + Math.cos(i * 1.047) * 8, 112 + Math.sin(i * 1.047) * 8, 4.5, V[i]);
    rond(c, 80, 112, 4, '#fff3c4');
    c.strokeStyle = '#e0b45a'; c.beginPath(); c.arc(80, 112, 61, 0, 7); c.stroke();
    for (const y of [32, 192]) { poly(c, [64, y + 8, 64, y - 4, 80, y - 16, 96, y - 4, 96, y + 8], '#e0b45a'); c.fillStyle = '#ffdf85'; c.fillRect(75, y - 5, 10, 11); }
  };

  /* atlas : 13 colonnes × 4 rangées pour les faces, cellule (0, 4) pour le dos */
  let atlas = null;
  C.atlas = function () {
    if (atlas) return atlas;
    atlas = document.createElement('canvas'); atlas.width = 13 * 160; atlas.height = 5 * 224;
    const c = atlas.getContext('2d');
    for (let n = 0; n <= 52; n++) { c.save(); c.translate((n % 13) * 160, ((n / 13) | 0) * 224); n < 52 ? C.dessinerFace(c, n) : C.dessinerDos(c); c.restore(); }
    return atlas;
  };
  /* n = null : le dos */
  C.poser = function (c, n, x, y, l, h) {
    const k = n == null ? 52 : n;
    c.drawImage(C.atlas(), (k % 13) * 160, ((k / 13) | 0) * 224, 160, 224, x, y, l || 80, h || 112);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* La pêche · les motifs brodés, dessinés au point : point lancé en remplissage, cordonnet d'or couché en contour.
   Toile carrée, tête vers la droite. PE.motif(id) → canvas (gardé). */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {}, T = 384, cache = {};
  /* les carpes peintes (images/carpes.webp : 3 × 2, tête à droite) habillent le motif à plat comme le volume */
  const PEINT = { vermillon: 0, calotte: 1, or: 2, nuit: 3, rayee: 4, hamecons: 5 };
  const DERIVE = { pois: [1, 'hue-rotate(-42deg) saturate(.92)'], dentelle: [1, 'grayscale(1) sepia(.35) hue-rotate(178deg) brightness(1.22)'] };
  function peinte(x, i, filtre) { const p = PE.planche, n = p.width / 3; x.filter = filtre || 'none'; x.drawImage(p, (i % 3) * n, (i / 3 | 0) * n, n, n, 0, 0, T, T); x.filter = 'none'; }
  /* seconde planche, facultative (images/prises.webp : 5 × 4, vues de dessus, tête ou haut vers la droite), dans cet ordre */
  const AUTRES = ['chaussette', 'bouton', 'lettre', 'cle', 'pantoufle', 'boite', 'geant', 'tortue', 'grenouille', 'oiseau', 'nenuphar', 'de', 'bobine', 'moufle', 'etoile', 'canard', 'cuillere', 'lunettes', 'pieuvre', 'tasse'];
  function autre(x, id) { const p = PE.planche2, n = p.width / 5, i = AUTRES.indexOf(id === 'jumelle' ? 'chaussette' : id); if (id === 'jumelle') { x.translate(T, 0); x.scale(-1, 1); } x.drawImage(p, (i % 5) * n, (i / 5 | 0) * n, n, n, 0, 0, T, T); }
  function rapiecee(x) {   // un morceau de chacune, recousu
    peinte(x, 0); x.save(); x.globalCompositeOperation = 'source-atop';   // la silhouette d'une seule, les étoffes des autres
    [[0, 4], [1, 2], [2, 3], [3, 1]].forEach(([k, i]) => { x.save(); x.beginPath(); x.moveTo(k * T / 6 - (k ? -14 : 20), 0); x.lineTo((k + 1) * T / 6 + 14, 0); x.lineTo((k + 1) * T / 6 - 14, T); x.lineTo(k * T / 6 - 14, T); x.clip(); peinte(x, i); x.restore(); });
    x.restore();
    x.save(); x.globalCompositeOperation = 'source-atop'; x.lineCap = 'round';
    for (let k = 1; k < 6; k++) { for (const [c, e, t] of [['#c8963c', 2.5, []], ['#fff0c8', 2.5, [7, 9]]]) { x.strokeStyle = c; x.lineWidth = e; x.setLineDash(t); x.beginPath(); x.moveTo(k * T / 6 + 14, 0); x.lineTo(k * T / 6 - 14, T); x.stroke(); } }
    x.restore();
  }
  let g = 1; const alea = () => (g = (g * 48271) % 2147483647) / 2147483647;
  const teinte = (c, k) => { const n = parseInt(c.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const OR = '#e8c06a', SOMBRE = '#3a2140', CREME = '#f4e6c8';
  /* chemins en coordonnées -100..100 */
  const chemin = (d) => new Path2D(d);
  const rond = (x, y, a, b = a, t = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, t, 0, 6.2832); return p; };
  /* remplissage au point lancé : fils parallèles serrés, chacun un peu différent */
  function satin(x, p, c, ang = 0, o = {}) {
    x.save(); x.fillStyle = teinte(c, -.18); x.fill(p); x.clip(p); x.rotate(ang); x.lineCap = 'round';
    const pas = o.pas || 3.6, L = o.long || 26;
    for (let y = -150; y < 150; y += pas) {
      let u = -150 - alea() * L;
      while (u < 150) {
        const l = L * (.7 + alea() * .6), v = y + (alea() - .5);
        x.strokeStyle = teinte(c, (alea() - .5) * .24 + (o.lustre ? .22 * Math.sin((y + u * .3) * .06) : 0)); x.lineWidth = pas * 1.02;
        x.beginPath(); x.moveTo(u, v); x.quadraticCurveTo(u + l / 2, v + (alea() - .5) * 2, u + l - 2, v); x.stroke();
        x.strokeStyle = 'rgba(255,245,220,.22)'; x.lineWidth = pas * .28; x.beginPath(); x.moveTo(u + 3, v - pas * .22); x.lineTo(u + l - 5, v - pas * .22); x.stroke();
        u += l;
      }
    }
    x.restore();
    x.save(); x.clip(p); x.strokeStyle = teinte(c, -.5); x.globalAlpha = .55; x.lineWidth = 9; x.stroke(p); x.restore();
  }
  /* cordonnet : un fil épais, torsadé */
  function cordon(x, p, c = OR, e = 4.5) {
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = teinte(c, -.6); x.lineWidth = e + 2.2; x.stroke(p);
    x.strokeStyle = c; x.lineWidth = e; x.stroke(p);
    x.strokeStyle = teinte(c, .6); x.lineWidth = e * .55; x.setLineDash([2.2, 4.4]); x.stroke(p);
    x.strokeStyle = teinte(c, -.35); x.setLineDash([1.2, 5.4]); x.lineDashOffset = 3; x.stroke(p);
    x.restore();
  }
  const bloc = (x, d, c, ang, o) => { const p = typeof d === 'string' ? chemin(d) : d; satin(x, p, c, ang, o); cordon(x, p, (o && o.bord) || OR, (o && o.e) || 4.5); return p; };
  const trait = (x, d, c = OR, e = 3) => cordon(x, chemin(d), c, e);
  const noeud = (x, a, b, ray, c) => { x.save(); const gr = x.createRadialGradient(a - ray * .3, b - ray * .3, 0, a, b, ray); gr.addColorStop(0, teinte(c, .6)); gr.addColorStop(.5, c); gr.addColorStop(1, teinte(c, -.55)); x.fillStyle = gr; x.beginPath(); x.arc(a, b, ray, 0, 6.2832); x.fill(); x.restore(); };
  const oeil = (x, a, b, ray = 8) => { noeud(x, a, b, ray + 2.5, CREME); noeud(x, a + 1, b, ray * .72, '#231433'); noeud(x, a + 3, b - 2.5, ray * .24, '#ffffff'); };

  /* ——— les carpes, vues de dessus ——— */
  const CORPS = 'M88 0C86-22 60-34 30-34C-5-34-38-18-58-7L-58 7C-38 18-5 34 30 34C60 34 86 22 88 0Z';
  function carpe(x, fond, nage, dessin, bord) {
    for (const s of [-1, 1]) {
      bloc(x, `M44 ${27 * s}C38 ${56 * s} 14 ${68 * s} -6 ${64 * s}C8 ${52 * s} 12 ${40 * s} 20 ${28 * s}Z`, nage, .5 * s, { e: 3.5, bord });
      bloc(x, `M-18 ${22 * s}C-24 ${38 * s} -36 ${44 * s} -48 ${42 * s}C-38 ${34 * s} -36 ${24 * s} -32 ${14 * s}Z`, nage, .4 * s, { e: 3, bord });
    }
    bloc(x, 'M-52-7C-68-14-80-40-96-42C-90-22-86-10-74 0C-86 10-90 22-96 42C-80 40-68 14-52 7Z', nage, 0, { e: 3.5, bord });
    for (const s of [-1, 1]) for (const k of [16, 30]) trait(x, `M-60 ${4 * s}Q-76 ${k * .6 * s} -90 ${k * s}`, OR, 1.8);
    const c = chemin(CORPS); satin(x, c, fond, 0, { lustre: true });
    x.save(); x.clip(c); if (dessin) dessin(); 
    x.strokeStyle = 'rgba(255,226,150,.75)'; x.lineWidth = 1.7;
    for (let i = 0; i < 6; i++) for (let j = -2; j <= 2; j++) { x.beginPath(); x.arc(26 - i * 14 - (j & 1) * 7, j * 11, 8, 1.9, 4.38); x.stroke(); }
    x.restore();
    cordon(x, c, bord || OR, 5); trait(x, 'M40 0C10-3-20 3-48 0', OR, 3);
    trait(x, 'M54-22C45-10 45 10 54 22', OR, 2.6);
    oeil(x, 68, -17, 8); oeil(x, 68, 17, 8);
    trait(x, 'M86-8C96-14 98-24 92-30', OR, 2.4); trait(x, 'M86 8C96 14 98 24 92 30', OR, 2.4);
  }
  const taches = (x, c, liste) => { for (const [a, b, u, v, t] of liste) satin(x, rond(a, b, u, v, t || 0), c, t || .6); };

  const D = {
    vermillon: (x) => carpe(x, '#e2562c', '#f29a4a', () => taches(x, CREME, [[45, -14, 22, 18], [-8, 12, 26, 16, .4], [-40, -6, 12, 10]])),
    or: (x) => carpe(x, '#e0a22e', '#f1c45c', () => taches(x, '#f7dc8a', [[20, 0, 46, 10], [-34, 0, 16, 8]]), '#fff0b8'),
    nuit: (x) => carpe(x, '#2b2a6e', '#5550a8', () => { for (let i = 0; i < 16; i++) etoileF(x, alea() * 120 - 50, alea() * 56 - 28, 3 + alea() * 4, '#ffe9a0'); }),
    patchwork: (x) => carpe(x, '#c8563f', '#6d9a8e', () => { const C = ['#d8a13a', '#4f7fa8', '#8a4b77', '#6d9a5a', '#f0dcae']; let k = 0; for (let a = -60; a < 90; a += 34) for (let b = -40; b < 40; b += 36) { const p = chemin(`M${a} ${b}l34 3l-3 36l-34-3Z`); satin(x, p, C[k++ % 5], (k % 3) * .8); x.setLineDash([5, 5]); x.strokeStyle = CREME; x.lineWidth = 2; x.stroke(p); x.setLineDash([]); } }),
    rayee: (x) => carpe(x, '#3f8f8a', '#e8d2a0', () => { for (let a = -50; a < 60; a += 30) satin(x, chemin(`M${a}-40h13v80h-13Z`), '#e8d2a0', 1.57); }),
    calotte: (x) => carpe(x, '#f2e9d8', '#f6efe2', () => { satin(x, rond(60, 0, 23, 21), '#c8313a', .2); noeud(x, 38, 0, 8, '#fff3e0'); }),
    pois: (x) => carpe(x, '#c9568a', '#e89ab8', () => { for (const [a, b] of [[40, -12], [20, 14], [0, -15], [-16, 8], [-34, -4], [28, -2], [6, 3], [50, 12]]) noeud(x, a, b, 6.5, CREME); }),
    dentelle: (x) => carpe(x, '#dfe8ee', '#f4f7fa', () => { x.strokeStyle = '#7f9ab8'; x.lineWidth = 2; for (let a = -50; a < 70; a += 17) for (let b = -32; b < 34; b += 16) { x.beginPath(); x.arc(a, b, 7, 0, 6.3); x.stroke(); noeud(x, a, b, 2.2, '#b8c8dc'); } }, '#cdd8e6'),
    chaussette: (x) => chaussette(x), jumelle: (x) => { x.scale(1, -1); chaussette(x); },
    bouton: (x) => { bloc(x, rond(0, 0, 78), '#c9873a', .5, { e: 7 }); cordon(x, rond(0, 0, 56), '#f0d08a', 4); satin(x, rond(0, 0, 53), '#b36a2c', -.5); for (const [a, b] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) { noeud(x, a, b, 10, '#3a1c18'); } trait(x, 'M-18-18L18 18', '#d8384a', 6); trait(x, 'M18-18L-18 18', '#d8384a', 6); },
    lettre: (x) => { bloc(x, 'M-82-52Q0-60 80-50Q86 0 82 52Q0 60-82 50Q-76 0-82-52Z', '#eadfc4', .15); trait(x, 'M-80-50L0 12L80-48', '#b99a6a', 3); noeud(x, 0, 12, 18, '#b8293c'); coeur(x, 0, 12, 9, '#ffd8a8'); for (const [a, b] of [[-56, 22], [-46, 36], [48, 30]]) satin(x, rond(a, b, 9, 12), '#a8c4cc', 1.2); bloc(x, 'M48-40h24v26h-24Z', '#5a8aa0', .8, { e: 2.5 }); },
    cle: (x) => { const p = rond(-52, 0, 34); p.moveTo(-36, 0); p.arc(-52, 0, 16, 0, 6.3, true); x.save(); satin(x, chemin('M-52-34a34 34 0 1 0 .1 0ZM-52-15a15 15 0 1 1-.1 0Z'), '#d8a83c', .4, { lustre: true }); x.restore(); cordon(x, rond(-52, 0, 34)); cordon(x, rond(-52, 0, 15)); bloc(x, 'M-20-9H84V9H66V34H52V18H44V30H30V9H-20Z', '#d8a83c', 0, { lustre: true }); noeud(x, -14, 0, 11, '#c8313a'); trait(x, 'M-16 8Q-6 34-30 52', '#c8313a', 4); trait(x, 'M-14 8Q8 30 2 56', '#c8313a', 4); },
    pantoufle: (x) => { bloc(x, 'M-84 6C-86-30-52-40-20-32C10-26 30-50 62-44C92-36 96 24 66 42C30 58-20 40-48 42C-74 44-82 30-84 6Z', '#6b3a78', .2); bloc(x, rond(-52, 2, 26, 22), '#2c1a3c', 1.2, { bord: CREME, e: 7 }); for (let i = 0; i < 22; i++) noeud(x, 40 + (alea() - .5) * 40, (alea() - .5) * 44, 9 + alea() * 6, '#f2e4d0'); etoileF(x, 0, 2, 13, OR); },
    hamecons: (x) => { carpe(x, '#55685a', '#7d8a6a', () => { taches(x, '#8f9668', [[10, -10, 20, 12], [-30, 10, 16, 10]]); trait(x, 'M30-30L46-8M34-16l8-8M32-24l8-4', '#d8c8a0', 2.4); }); for (const [a, b, s] of [[86, 10, 1], [74, 26, 1], [82, -16, -1]]) trait(x, `M${a} ${b}q16 ${6 * s} 12 ${20 * s}q-4 ${10 * s}-13 ${2 * s}`, '#cfd6e0', 3.5); x.save(); x.fillStyle = '#55685a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(68, 17 * s - 6 * s, 11, 5, .25 * s, 0, 6.3); x.fill(); } x.restore(); trait(x, 'M58-27L80-19', SOMBRE, 4); trait(x, 'M58 27L80 19', SOMBRE, 4); },
    boite: (x) => { bloc(x, 'M-66-62H66Q74 0 66 62H-66Q-74 0-66-62Z', '#8a2d4a', .78, { e: 6 }); cordon(x, chemin('M-50-46H50V46H-50Z'), OR, 3); bloc(x, 'M-13-64H13V64H-13Z', '#e0b04a', 1.57, { e: 3 }); bloc(x, 'M-68-13H68V13H-68Z', '#e0b04a', 0, { e: 3 }); noeud(x, 0, 0, 15, '#d8a83c'); noeud(x, 0, -2, 5, '#2c1420'); x.fillStyle = '#2c1420'; x.fillRect(-2.5, -1, 5, 10); },
    geant: (x) => { const p = chemin('M-70 0C-66-52-20-78 34-70C70-62 84-30 82 0C84 30 70 62 34 70C-20 78-66 52-70 0Z'); satin(x, p, '#2f6f86', 0, { lustre: true }); x.save(); x.clip(p); const C = ['#48a0a4', '#6a5aa8', '#c89a48', '#2f6f86']; for (let i = 0; i < 7; i++) cordon(x, rond(-86, 0, 24 + i * 25), C[i % 4], 7); for (let a = -1.2; a <= 1.2; a += .3) trait(x, `M-70 0L${Math.cos(a) * 190 - 70} ${Math.sin(a) * 190}`, CREME, 1.4); x.restore(); cordon(x, p, OR, 7); },
    ombre: (x) => { x.filter = 'blur(5px)'; x.fillStyle = '#01040e'; x.fill(chemin('M92 0C88-30 40-46 0-36C-8-58-30-62-42-56C-34-46-36-38-40-30C-56-22-68-12-72-10C-80-24-92-34-102-34C-94-14-94 14-102 34C-92 34-80 24-72 10C-68 12-56 22-40 30C-36 38-34 46-42 56C-30 62-8 58 0 36C40 46 88 30 92 0Z')); x.filter = 'none'; noeud(x, 58, -20, 6, '#ffd070'); noeud(x, 58, 20, 6, '#ffd070'); },
    nageoire: (x) => { const p = chemin('M100-14C60-22 30-16 4-12C-20-30-46-92-96-90C-76-56-78-26-54 0C-78 26-76 56-96 90C-46 92-20 30 4 12C30 16 60 22 100 14Z'); satin(x, p, '#3a5a9a', 0, { lustre: true }); x.save(); x.clip(p); for (let a = -1.15; a <= 1.15; a += .19) trait(x, `M-40 0Q-70 ${a * 30} ${-40 - Math.cos(a) * 90} ${Math.sin(a) * 120}`, '#8ad0c8', 2.6); for (let i = 0; i < 9; i++) for (let j = -1; j <= 1; j++) cordon(x, rond(i * 15 - 14, j * 12 + (i & 1) * 6, 8, 9), '#c89a48', 2); x.restore(); cordon(x, p, OR, 5);
      x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(-55, 0, 45, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(-55, -106, 100, 212); x.fillStyle = '#000'; x.fillRect(44, -106, 70, 212); x.globalCompositeOperation = 'source-over'; },
    tortue: (x) => { for (const [a, b, t] of [[40, -50, -.7], [40, 50, .7], [-44, -46, -2.3], [-44, 46, 2.3]]) bloc(x, rond(a, b, 25, 13, t), '#8aa84a', t, { e: 3.5 }); bloc(x, rond(74, 0, 24, 19), '#9ab858', 0); oeil(x, 82, -11, 5.5); oeil(x, 82, 11, 5.5); trait(x, 'M-66 0Q-80 4-90-4', OR, 5); bloc(x, rond(0, 0, 66, 56), '#5a6f2c', .3, { e: 6 }); const h = (a, b, s, c) => { let d = ''; for (let i = 0; i < 6; i++) d += (i ? 'L' : 'M') + (a + Math.cos(i * 1.047) * s) + ' ' + (b + Math.sin(i * 1.047) * s); bloc(x, d + 'Z', c, i6(), { e: 2.8 }); }; let k = 0; const i6 = () => (k++) * .9; h(0, 0, 22, '#c89a3a'); for (let i = 0; i < 6; i++) h(Math.cos(i * 1.047 + .52) * 40, Math.sin(i * 1.047 + .52) * 35, 15, i % 2 ? '#a8603a' : '#7f8f3a'); },
    grenouille: (x) => { for (const s of [-1, 1]) { bloc(x, `M-24 ${30 * s}C-80 ${44 * s} -86 ${74 * s} -30 ${70 * s}L-2 ${82 * s}L-4 ${62 * s}C-30 ${54 * s} -30 ${52 * s} -6 ${40 * s}Z`, '#4f9a4a', .6 * s); bloc(x, `M30 ${26 * s}Q56 ${34 * s} 66 ${62 * s}L82 ${56 * s}L72 ${48 * s}Q66 ${26 * s} 46 ${16 * s}Z`, '#4f9a4a', -.6 * s); } bloc(x, rond(4, 0, 56, 42), '#62b050', 0); satin(x, rond(-12, 0, 26, 16), '#c8d860', .5); for (const s of [-1, 1]) { bloc(x, rond(46, 27 * s, 19), '#72c058', s); oeil(x, 48, 27 * s, 10); } trait(x, 'M58-12Q70 0 58 12', SOMBRE, 3.5); },
    oiseau: (x) => { for (const s of [-1, 1]) { bloc(x, `M26 ${14 * s}C14 ${64 * s} -18 ${88 * s} -58 ${80 * s}C-34 ${62 * s} -30 ${40 * s} -20 ${20 * s}Z`, '#3a7ab8', .7 * s); trait(x, `M12 ${24 * s}Q-10 ${56 * s} -40 ${72 * s}`, CREME, 2); } bloc(x, 'M-34-10L-96-30L-80 0L-96 30L-34 10Z', '#2a5a94', 0); bloc(x, rond(6, 0, 50, 27), '#4f92cc', .1); satin(x, rond(20, 0, 22, 13), '#f2b04a', .4); bloc(x, rond(58, 0, 24), '#4f92cc', .5); bloc(x, 'M78-10L100 0L78 10Z', '#e8a030', 0, { e: 3 }); oeil(x, 64, -13, 6); oeil(x, 64, 13, 6); },
    nenuphar: (x) => { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * .698 + k * .35); bloc(x, k ? 'M0-14C30-26 52-14 62 0C52 14 30 26 0 14Z' : 'M0-18C38-40 72-22 88 0C72 22 38 40 0 18Z', k ? '#f4a8b8' : '#e87896', 0, { e: 3 }); x.restore(); } noeud(x, 0, 0, 22, '#e8b030'); for (let i = 0; i < 12; i++) noeud(x, Math.cos(i * .52) * 14, Math.sin(i * .52) * 14, 5, '#ffe07a'); },
    de: (x) => { bloc(x, 'M-52-50Q20-62 52-40Q76 0 52 40Q20 62-52 50Q-66 0-52-50Z', '#a8b4c4', 1.57, { lustre: true }); bloc(x, rond(-52, 0, 13, 52), '#6a7488', 0, { e: 6 }); for (let a = -20; a < 55; a += 17) for (let b = -34; b < 40; b += 17) noeud(x, a, b + (a & 1) * 6, 5, '#58627a'); },
    bobine: (x) => { trait(x, 'M10 36C30 80-30 90-40 66C-50 44-88 60-92 82', '#d8384a', 5); bloc(x, 'M-40-36H40V36H-40Z', '#d8384a', 1.57, { lustre: true }); for (const s of [-1, 1]) bloc(x, rond(50 * s, 0, 17, 56), '#b87a44', 1.57, { e: 4 }); for (let a = -30; a < 35; a += 12) trait(x, `M${a}-36l8 72`, '#f08a90', 1.6); },
    moufle: (x) => { bloc(x, 'M-46-40H28C84-44 92 40 28 40H8C14 74-34 78-34 40H-46Z', '#c8403c', .1); bloc(x, 'M-82-44H-44V44H-82Z', '#f2e4c8', 1.57); for (let b = -34; b < 40; b += 13) trait(x, `M-80 ${b}H-46`, '#c8b490', 2); flocon(x, 24, -2, 24); },
    etoile: (x) => { etoileB(x, 0, 0, 92, '#f0c040'); etoileB(x, 0, 0, 40, '#fff0a8'); oeil(x, 16, -12, 7); oeil(x, 16, 12, 7); },
    canard: (x) => { bloc(x, 'M-80 0Q-96-30-60-40Q0-66 44-34Q62 0 44 34Q0 66-60 40Q-96 30-80 0Z', '#f2c82c', 0); for (const s of [-1, 1]) bloc(x, rond(-22, 28 * s, 36, 17, -.2 * s), '#e8b020', .3 * s, { e: 3 }); bloc(x, rond(46, 0, 32), '#fad844', .6); bloc(x, 'M72-18Q104-16 100 0Q104 16 72 18Z', '#e8702c', 0); oeil(x, 56, -16, 6.5); oeil(x, 56, 16, 6.5); },
    cuillere: (x) => { bloc(x, 'M-92-9Q-20-14 18-6L18 6Q-20 14-92 9Q-100 0-92-9Z', '#b8c4d4', 0, { lustre: true }); noeud(x, -82, 0, 9, '#c8313a'); bloc(x, rond(52, 0, 40, 30), '#c8d2e0', .6, { lustre: true }); satin(x, chemin('M30-6C40-26 74-22 78-4C84 16 56 20 44 12C30 14 22 6 30-6Z'), '#a82050', .9); noeud(x, 56, -6, 6, '#e86088'); },
    lunettes: (x) => { for (const s of [-1, 1]) { satin(x, rond(8, 44 * s, 34, 34), '#8ac0d8', -.7, { lustre: true }); cordon(x, rond(8, 44 * s, 36, 36), '#d8a83c', 9); trait(x, `M-4 ${34 * s}l18 -12`, CREME, 3); trait(x, `M8 ${80 * s}Q-40 ${90 * s}-84 ${70 * s}q-14-8-6-18`, '#d8a83c', 7); } trait(x, 'M20-10Q40 0 20 10', '#d8a83c', 7); },
    pieuvre: (x) => { for (let i = 0; i < 8; i++) { const a = 1.25 + i * .54; for (let k = 0; k < 6; k++) { const d = 30 + k * 12, t = a + Math.sin(k * .8 + i) * .22; noeud(x, Math.cos(t) * d, Math.sin(t) * d, 13 - k * 1.5, k % 2 ? '#e87a9a' : '#a8508a'); } } bloc(x, rond(22, 0, 44, 42), '#c0609a', .4); oeil(x, 42, -17, 11); oeil(x, 42, 17, 11); trait(x, 'M56-5Q62 0 56 5', SOMBRE, 3); },
    tasse: (x) => { bloc(x, rond(0, 0, 84), '#e8eef4', .5, { e: 5 }); cordon(x, rond(0, 0, 74), '#5a8ac0', 3); trait(x, 'M52-22C96-40 104 40 52 22', '#f4f0e8', 13); bloc(x, rond(0, 0, 58), '#f4f0e8', 1, { e: 7 }); satin(x, rond(0, 0, 45), '#b8702c', 0, { lustre: true }); trait(x, 'M-6 0C-6-14 20-12 18 4C16 24-24 22-24-4C-22-34 26-36 34-4', '#e8b060', 3.5); }
  };
  function chaussette(x) { const p = bloc(x, 'M-92-34H4C26-36 40-52 66-46C100-34 98 22 66 30C40 36 24 22 6 30L-92 30Q-84 0-92-34Z', '#3f8a8a', 1.57); x.save(); x.clip(p); for (let a = -66; a < 20; a += 28) satin(x, chemin(`M${a}-60h13v120h-13Z`), '#f0dcae', 1.57); satin(x, rond(78, -10, 26, 34), '#c8486a', .4); x.restore(); cordon(x, p); bloc(x, 'M-96-36H-74V32H-96Z', '#c8486a', 0, { e: 3 }); }
  function etoileP(a, b, s, k = .46) { const p = new Path2D(); for (let i = 0; i < 10; i++) { const t = i * .6283, ray = i % 2 ? s * k : s; p[i ? 'lineTo' : 'moveTo'](a + Math.cos(t) * ray, b + Math.sin(t) * ray); } p.closePath(); return p; }
  function etoileF(x, a, b, s, c) { x.fillStyle = c; x.fill(etoileP(a, b, s)); }
  function etoileB(x, a, b, s, c) { bloc(x, etoileP(a, b, s, .5), c, .6, { lustre: true }); }
  function coeur(x, a, b, s, c) { x.save(); x.translate(a, b); x.fillStyle = c; x.fill(chemin(`M0 ${s}C${-s * 1.6} ${-s * .1} ${-s * .7} ${-s * 1.3} 0 ${-s * .4}C${s * .7} ${-s * 1.3} ${s * 1.6} ${-s * .1} 0 ${s}Z`)); x.restore(); }
  function flocon(x, a, b, s) { for (let i = 0; i < 3; i++) { const t = i * 1.047; trait(x, `M${a - Math.cos(t) * s} ${b - Math.sin(t) * s}L${a + Math.cos(t) * s} ${b + Math.sin(t) * s}`, CREME, 3); } noeud(x, a, b, 6, CREME); }

  /* l'œil brodé de la très grande chose : ouvert de 0 à 1 */
  PE.oeil = (ouvert) => {
    const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'); g = 4242; x.translate(T / 2, T / 2); x.scale(T / 212, T / 212);
    const amande = (h) => chemin(`M-96 0C-56 ${-h} 48 ${-h * 1.08} 96 -4C50 ${h} -54 ${h * .96} -96 0Z`);
    satin(x, amande(74), '#1c2a62', .25, { lustre: true });
    if (ouvert > .02) {
      const a = amande(62 * ouvert); x.save(); x.clip(a);
      satin(x, rond(0, 0, 100, 70), '#f2e2b8', 0);
      for (const [ra, col, an] of [[50, '#b8601c', .6], [40, '#e8a82c', -.7], [29, '#f6d060', 1.2], [20, '#2c7a70', -.2]]) { satin(x, rond(4, 0, ra), col, an, { lustre: true }); cordon(x, rond(4, 0, ra), '#ffe09a', 2.4); }
      for (let i = 0; i < 28; i++) trait(x, `M${4 + Math.cos(i * .2244) * 22} ${Math.sin(i * .2244) * 22}L${4 + Math.cos(i * .2244) * 46} ${Math.sin(i * .2244) * 46}`, '#7a2c10', 1.3);
      noeud(x, 4, 0, 17, '#150a24'); noeud(x, 14, -9, 7, '#ffffff'); noeud(x, -5, 9, 3, '#ffe8b0'); x.restore(); cordon(x, a, OR, 6);
    }
    for (let i = 0; i < 11; i++) { const u = -74 + i * 15, h = 60 * Math.max(ouvert, .1) * (1 - (u / 96) ** 2); trait(x, `M${u} ${-h * .82}q${u * .06} ${-14} ${u * .16} ${-22}`, OR, 2.6); }
    cordon(x, amande(74), '#c89a48', 4);
    return c;
  };
  PE.satin = satin; PE.cordon = cordon; PE.teinte = teinte;
  PE.motif = (id) => {
    if (cache[id]) return cache[id];
    const c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d');
    g = 11 + id.length * 977 + id.charCodeAt(0) * 31;
    if (PE.planche2 && AUTRES.includes(id === 'jumelle' ? 'chaussette' : id)) autre(x, id);
    else if (PE.planche && id in PEINT) peinte(x, PEINT[id]);
    else if (PE.planche && id in DERIVE) peinte(x, ...DERIVE[id]);
    else if (PE.planche && id === 'patchwork') rapiecee(x);
    else { x.translate(T / 2, T / 2); x.scale(T / 212, T / 212); (D[id] || D.bouton)(x); }
    return (cache[id] = c);
  };
  /* la laine : une tuile de points noués. R = relief clair/sombre, répétable. */
  PE.laine = (n = 256, m = 8) => {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), s = n / m;
    x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, n, n); g = 5; x.lineCap = 'round';
    for (let j = -1; j <= m; j++) for (let i = -1; i <= m; i++) {
      const a = (i + .5 + (j & 1) * .5) * s, b = (j + .5) * s, k = 118 + alea() * 50;
      for (let f = 0; f < 7; f++) {
        const u = (f - 3) * s * .12 + (alea() - .5) * 2, v = Math.round(k + (f - 3) * -9 + (alea() - .5) * 44);
        const trace = (da, db) => { x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = s * .13; x.beginPath(); x.moveTo(a + da + u - s * .18, b + db + s * .46); x.quadraticCurveTo(a + da + u * 1.4, b + db, a + da + u + s * .22, b + db - s * .44); x.stroke(); };
        g = (g || 1); const e = g; for (const da of [-n, 0, n]) for (const db of [-n, 0, n]) { g = e; trace(da, db); }
      }
    }
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);

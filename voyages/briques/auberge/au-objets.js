/* L'Auberge · repères des images découpées (atlas d'objets, cadres) et de quoi les peindre. */
(function (AU) {
  'use strict';
  /* cadres : [largeur, hauteur, ouverture x0, y0, x1, y1] de images/gal-cadre-NN */
  AU.cadres = [[383, 525, 90, 142, 297, 434], [365, 370, 35, 35, 332, 336], [385, 467, 87, 85, 298, 380], [392, 407, 72, 81, 317, 330], [294, 432, 39, 39, 256, 394], [377, 404, 78, 74, 301, 331], [400, 402, 84, 85, 316, 322], [274, 413, 32, 34, 244, 380], [421, 449, 96, 117, 327, 347], [385, 448, 86, 86, 294, 371], [398, 408, 81, 84, 317, 325], [310, 428, 43, 43, 265, 384]];
  /* objets : [x, y, l, h] dans images/obj-<planche> */
  AU.planches = {"dej":[[0,0,172,209],[174,0,175,147],[351,0,160,108],[513,0,167,122],[682,0,142,144],[826,0,174,149],[0,211,174,143],[176,211,174,156],[352,211,164,177],[518,211,174,107],[694,211,150,181],[846,211,160,183],[0,396,157,169],[159,396,125,200],[286,396,174,153],[462,396,93,180],[557,396,174,168],[733,396,173,163],[0,598,174,151],[176,598,149,174],[327,598,168,210],[497,598,142,209],[641,598,115,210],[758,598,126,151],[0,810,174,171],[176,810,173,208],[351,810,169,149],[522,810,95,176],[619,810,175,125],[796,810,176,150]],"hor":[[0,0,121,193],[123,0,120,179],[245,0,148,188],[395,0,129,180],[526,0,136,210],[664,0,105,183],[771,0,145,148],[0,212,135,130],[137,212,114,131],[253,212,152,152],[407,212,144,137],[553,212,153,143],[708,212,131,144],[841,212,160,132],[0,366,154,137],[156,366,80,182],[238,366,145,149],[385,366,158,149],[545,366,135,125],[682,366,65,177],[749,366,140,148],[891,366,125,173],[0,550,178,121],[180,550,127,181],[309,550,148,117],[459,550,114,177],[575,550,157,175],[734,550,147,135],[0,733,153,139],[155,733,159,125]],"bib":[[0,0,162,150],[164,0,168,110],[334,0,118,189],[454,0,120,190],[576,0,168,112],[746,0,166,114],[0,192,155,210],[157,192,175,137],[334,192,174,177],[510,192,164,150],[676,192,156,148],[834,192,171,156],[0,404,152,169],[154,404,102,204],[258,404,131,197],[391,404,168,165],[561,404,115,197],[678,404,96,185],[776,404,164,139],[0,610,154,176],[156,610,136,201],[294,610,140,206],[436,610,161,116],[599,610,167,150],[768,610,158,163],[928,610,90,207],[0,819,169,125],[171,819,143,130],[316,819,112,190],[430,819,170,120]]};
  const N = AU.noyau, prets = (AU.pretes = {});
  /* charge des images incluses ; fn() à chaque arrivée */
  AU.charger = function (noms, fn) {
    return Promise.all(noms.map((n) => N.image(n).then((i) => { if (i) { prets[n] = i; fn && fn(n); } return i; })));
  };
  /* pose l'objet i d'une planche : (x, y) = milieu du pied, h = hauteur voulue ; ombre = contact au sol (0..1) */
  AU.objet = function (c, planche, i, x, y, h, o) {
    o = o || {};
    const img = prets['obj-' + planche], r = AU.planches[planche][i];
    if (!img || !r) return null;
    const l = h * r[2] / r[3];
    if (o.ombre) {
      c.save(); c.translate(x + l * 0.06, y - h * 0.015); c.scale(1, 0.2);
      const g = c.createRadialGradient(0, 0, l * 0.1, 0, 0, l * 0.66);
      g.addColorStop(0, 'rgba(10,4,0,' + 0.72 * o.ombre + ')'); g.addColorStop(0.6, 'rgba(10,4,0,' + 0.3 * o.ombre + ')'); g.addColorStop(1, 'rgba(10,4,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, l * 0.66, 0, 7); c.fill(); c.restore();
    }
    c.save(); c.translate(x, y - h / 2); if (o.angle) c.rotate(o.angle); if (o.miroir) c.scale(-1, 1);
    c.drawImage(img, r[0], r[1], r[2], r[3], -l / 2, -h / 2, l, h); c.restore();
    return { x: x - l / 2, y: y - h, l, h };
  };

  /* ── objets éclairés à la bougie et vraiment posés (jeux) ──
     Chaque objet est préparé une fois : les longs outils sont couchés à plat, la teinte chaude vient d'un côté,
     le bas est assombri, et l'on relève sa base réelle pour l'ombre de contact. */
  const COUCHES = { dej: { 18: 0.62, 19: 0.62 }, hor: { 9: 0.7, 10: 0.6, 11: 0.6, 12: 0.7, 18: 0.7, 7: 0.55, 27: 0.55 }, bib: { 7: 0.75, 19: 0.6 } };
  const longs = { dej: [18, 19], hor: [9, 10, 11, 12, 18], bib: [7, 19] };
  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };
  const caches = {};
  function preparer(planche, i, cote) {
    const cle = planche + i + ':' + cote;
    if (caches[cle]) return caches[cle];
    const img = prets['obj-' + planche], r = AU.planches[planche][i];
    if (!img || !r) return null;
    let cv = toile(r[2], r[3]); cv.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    const alpha = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    if (longs[planche].includes(i)) {          // couché : le grand axe devient horizontal
      const d = alpha(cv); let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 128) { n++; mx += x; my += y; }
      mx /= n; my /= n;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 128) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
      const a = 0.5 * Math.atan2(2 * xy, xx - yy), D = Math.ceil(Math.hypot(cv.width, cv.height)), t = toile(D, D), g = t.getContext('2d');
      g.translate(D / 2, D / 2); g.rotate(-a); g.drawImage(cv, -mx, -my); cv = t;
    }
    /* rogner au plus juste, puis aplatir ce qui est couché */
    let d = alpha(cv), x0 = cv.width, x1 = 0, y0 = cv.height, y1 = 0;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const sq = (COUCHES[planche] && COUCHES[planche][i]) || 1, l = x1 - x0 + 1, h = Math.max(4, Math.round((y1 - y0 + 1) * sq));
    const net = toile(l, h); net.getContext('2d').drawImage(cv, x0, y0, l, y1 - y0 + 1, 0, 0, l, h);
    /* lumière : chaude du côté de la flamme, brune à l'opposé, le pied dans l'ombre */
    const lit = toile(l, h), g = lit.getContext('2d');
    g.drawImage(net, 0, 0);
    g.globalCompositeOperation = 'multiply';
    let gr = g.createLinearGradient(cote < 0 ? 0 : l, 0, cote < 0 ? l : 0, h * 0.35);
    gr.addColorStop(0, 'rgb(255,243,216)'); gr.addColorStop(0.55, 'rgb(244,214,176)'); gr.addColorStop(1, 'rgb(180,140,112)');
    g.fillStyle = gr; g.fillRect(0, 0, l, h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(net, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    gr = g.createLinearGradient(0, h, 0, h * 0.68); gr.addColorStop(0, 'rgba(28,10,0,.62)'); gr.addColorStop(1, 'rgba(28,10,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, l, h);
    /* silhouette pour l'ombre portée */
    const sil = toile(l, h), gs = sil.getContext('2d'); gs.drawImage(net, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = '#0c0300'; gs.fillRect(0, 0, l, h);
    /* la base : ce qui touche vraiment le bois (les dix pour cent du bas) */
    d = alpha(net); let b0 = l, b1 = 0;
    for (let y = Math.floor(h * 0.9); y < h; y++) for (let x = 0; x < l; x++) if (d[(y * l + x) * 4 + 3] > 110) { if (x < b0) b0 = x; if (x > b1) b1 = x; }
    if (b1 <= b0) { b0 = 0; b1 = l; }
    return (caches[cle] = { img: lit, sil, l, h, b0, b1 });
  }
  /* pose l'objet : (x, y) = le point où il touche la surface ; h = hauteur voulue, lmax = largeur à ne pas dépasser ;
     cote = côté de la flamme (-1 gauche, 1 droite). Rend le rectangle occupé. */
  AU.poser = function (c, planche, i, x, y, h, o) {
    o = o || {};
    const cote = o.cote || -1, S = preparer(planche, i, cote);
    if (!S) return null;
    let e = h / S.h; if (o.lmax && S.l * e > o.lmax) e = o.lmax / S.l;
    const l = S.l * e, ht = S.h * e, bx = (S.b0 + S.b1) / 2 * e - l / 2, br = Math.max(l * 0.16, (S.b1 - S.b0) / 2 * e);
    /* ombre portée, couchée à l'opposé de la flamme */
    c.save(); c.translate(x, y - ht * 0.012); c.transform(1, 0, cote * 0.7, 0.24, 0, 0); c.globalAlpha = 0.34;
    c.drawImage(S.sil, -l / 2, -ht, l, ht); c.restore();
    /* ombre de contact, serrée sous la base */
    const contact = (rx, ry, a) => { c.save(); c.translate(x + bx - cote * rx * 0.08, y - ry * 0.45); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(10,3,0,' + a + ')'); g.addColorStop(0.62, 'rgba(10,3,0,' + a * 0.75 + ')'); g.addColorStop(1, 'rgba(10,3,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill(); c.restore(); };
    contact(br * 1.7, Math.max(2, Math.min(br * 0.5, ht * 0.22)), 0.5); contact(br * 1.15, Math.max(1.5, Math.min(br * 0.24, ht * 0.11)), 0.82);
    c.drawImage(S.img, x - l / 2, y - ht, l, ht);
    return { x: x - l / 2, y: y - ht, l, h: ht };
  };
})(window.AU);

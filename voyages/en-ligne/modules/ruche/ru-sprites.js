/* Ruche — atlas de sprites origami (planches détourées, ru-images.js) : chargement, dessin recentré, repli sans image.
   RUSP.dessiner(c, planche, index, x, y, h, { rot, flip, alpha, ancre: 'centre' | 'bas', largeur }) ; RUSP.pret ; RUSP.taille(planche, index) → [w, h] */
(function (g) {
  'use strict';
  const IM = (typeof IMAGES_RU !== 'undefined' ? IMAGES_RU : null) || { planches: {}, washi: 'data:,', kraft: 'data:,' };
  const imgs = {}, S = { pret: false, restantes: 0, ecouteurs: [] };
  S.ecouter = (f) => { S.ecouteurs.push(f); };
  function charger(cle, src, fin) {
    if (!src || src === 'data:,') { fin && fin(null); return; }
    const im = new Image(); S.restantes++;
    im.onload = () => { imgs[cle] = im; if (--S.restantes === 0) S.pret = true; fin && fin(im); S.ecouteurs.forEach((f) => { try { f(cle); } catch (e) { /* */ } }); };
    im.onerror = () => { if (--S.restantes === 0) S.pret = true; };
    im.src = src;
  }
  S.charger = () => {
    if (S.lance) return; S.lance = true;
    for (const id of Object.keys(IM.planches)) charger(id, IM.planches[id].src);
    charger('washi', IM.washi, (im) => { document.documentElement.style.setProperty('--washi', 'url(' + IM.washi + ')'); });
    charger('kraft', IM.kraft, () => { document.documentElement.style.setProperty('--kraft', 'url(' + IM.kraft + ')'); });
    if (!S.restantes) S.pret = true;
  };
  S.img = (id) => imgs[id] || null;
  S.rect = (p, i) => { const P = IM.planches[p]; return P && P.rects[i] ? P.rects[i] : null; };
  S.taille = (p, i) => { const r = S.rect(p, i); return r ? [r[2], r[3]] : [64, 64]; };
  const RETRAIT = { dessus: '#d99a2b', vol: '#d99a2b', fb: '#8a5a2a' };
  /* h : hauteur voulue en pixels CSS (ou largeur si o.largeur) */
  S.dessiner = (c, p, i, x, y, h, o) => {
    o = o || {}; const im = imgs[p], r = S.rect(p, i);
    c.save(); if (o.alpha != null) c.globalAlpha *= o.alpha; c.translate(x, y); if (o.rot) c.rotate(o.rot);
    if (!im || !r) { // repli : une pastille de papier de la couleur de l'espèce
      c.fillStyle = RETRAIT[p] || '#c9a66b'; c.beginPath(); c.ellipse(0, 0, (h || 20) * 0.28, (h || 20) * 0.45, 0, 0, 7); c.fill(); c.restore(); return;
    }
    const k = o.largeur ? o.largeur / r[2] : h / r[3], w = r[2] * k, hh = r[3] * k;
    if (o.flip) c.scale(-1, 1); if (o.ech) c.scale(o.ech[0], o.ech[1]);
    c.drawImage(im, r[0], r[1], r[2], r[3], -w / 2, o.ancre === 'bas' ? -hh : -hh / 2, w, hh); c.restore();
  };
  S.carte = (id) => imgs[id];
  g.RUSP = S;
})(window);

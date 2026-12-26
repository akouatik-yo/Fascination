/* La peau du ciel · le vitrail installé : la fenêtre de l'atelier le porte, dans la carte des reflets (BU.film.porter)
   et dans le fond peint derrière la grande bulle. Changer une pièce : le ciel est recuit une fois.
   BU.vitrailLumiere : installe, poser(oui), suivre(), fond(image) → image à peindre derrière la bulle, outil (rouvrir la fenêtre). */
(function (racine) {
  'use strict';
  const BU = racine.BU;
  let version = -1, attente = 0, toile = null, travail = Promise.resolve();
  const appliquer = () => {
    const V = BU.vitrail; version = V.version;
    travail = travail.then(async () => {
      await BU.ciel(); await BU.film.porter(L.installe ? V.texture : null);
      if (BU.coquille.id === 'bulle') BU.lieux.bulle.decor();
    }).catch((e) => console.error(e));
    return travail;
  };
  const L = BU.vitrailLumiere = {
    installe: false,
    poser(oui) { if (oui && !BU.vitrail.texture) return travail; L.installe = !!oui; BU.dire('verre', {}); return appliquer(); },
    /* appelé par la ville à chaque image : une pièce recolorée, et le reflet suit peu après */
    suivre(dt) { if (!L.installe || BU.vitrail.version === version) { attente = 0; return; } if ((attente += dt) > 0.6) { attente = 0; appliquer(); } },
    finir() { return L.installe && BU.vitrail.version !== version ? appliquer() : travail; },
    /* le vitrail dans l'ouverture du fond peint (images/fenetre, 2,33:1), un peu flou et retenu : la bulle reste la plus claire */
    fond(image) {
      if (!L.installe || !BU.vitrail.toile) return image;
      const l = image.naturalWidth, h = image.naturalHeight, t = toile || (toile = document.createElement('canvas'));
      t.width = l; t.height = h; const c = t.getContext('2d'), X = (v) => v * l / 1200, Y = (v) => v * h / 514;
      c.drawImage(image, 0, 0);
      c.save(); c.beginPath(); c.moveTo(X(333), 0); c.lineTo(X(861), 0); c.lineTo(X(857), Y(410)); c.lineTo(X(322), Y(410)); c.closePath(); c.clip();
      c.filter = 'blur(' + (h * 0.008).toFixed(1) + 'px) brightness(.46) saturate(1.05)';
      c.drawImage(BU.vitrail.toile, X(318), Y(-6), X(548), Y(422));
      c.restore();
      /* la lumière colorée qui tombe sur le rebord */
      c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.26; c.filter = 'blur(' + (h * 0.03).toFixed(1) + 'px)';
      c.drawImage(BU.vitrail.toile, X(290), Y(405), X(600), Y(70)); c.restore();
      t.naturalWidth = l; t.naturalHeight = h; return t;
    },
    outil: { id: 'fenetre', nom: 'Rouvrir la fenêtre', icone: '<path d="M4 4h6v16H4zM20 4h-6v16h6zM4 12h6M14 12h6"/>', action: () => L.poser(false), visible: () => L.installe }
  };
})(window);

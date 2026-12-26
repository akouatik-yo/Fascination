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
    /* le vitrail dans l'ouverture du fond peint (images/fenetre, 2,33:1), allumé par le premier rayon : chaud et éclatant en haut à gauche,
       profond ailleurs (la bulle doit se lire), et ses couleurs qui débordent sur les battants et le bois */
    fond(image) {
      if (!L.installe || !BU.vitrail.toile) return image;
      const l = image.naturalWidth, h = image.naturalHeight, t = toile || (toile = document.createElement('canvas'));
      t.width = l; t.height = h; const c = t.getContext('2d'), X = (v) => v * l / 1200, Y = (v) => v * h / 514, V = BU.vitrail.toile;
      const ouverture = () => { c.moveTo(X(333), 0); c.lineTo(X(861), 0); c.lineTo(X(857), Y(410)); c.lineTo(X(322), Y(410)); c.closePath(); };
      const rond = (g, x, y, r, arrets) => { const d = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), X(r)); for (const [p, k] of arrets) d.addColorStop(p, k); return d; };
      /* les verres, chauffés : les blancs virent à l'or */
      const verres = (filtre) => { const u = document.createElement('canvas'); u.width = l; u.height = h; const g = u.getContext('2d');
        g.filter = filtre + ' blur(' + (h * 0.0022).toFixed(1) + 'px)'; g.drawImage(V, X(318), Y(-6), X(548), Y(422)); g.filter = 'none';
        g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffd58c'; g.fillRect(0, 0, l, h); return [u, g]; };
      c.drawImage(image, 0, 0);
      c.save(); c.beginPath(); ouverture(); c.clip();
      c.drawImage(verres('brightness(.28) saturate(1.75)')[0], 0, 0);
      const [clair, g] = verres('brightness(1.75) saturate(1.45)');
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = rond(g, 372, 100, 390, [[0, '#000'], [0.42, 'rgba(0,0,0,.9)'], [0.72, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, l, h);
      c.drawImage(clair, 0, 0);
      c.globalCompositeOperation = 'screen'; c.fillStyle = rond(c, 368, 95, 260, [[0, 'rgba(255,208,120,.62)'], [0.4, 'rgba(255,170,72,.24)'], [1, 'rgba(255,150,60,0)']]); c.fillRect(0, 0, l, h);
      /* le rayon lui-même, en biais, depuis le coin du haut */
      c.filter = 'blur(' + (h * 0.03).toFixed(1) + 'px)'; const ray = c.createLinearGradient(X(340), Y(20), X(640), Y(380)); ray.addColorStop(0, 'rgba(255,214,140,.42)'); ray.addColorStop(1, 'rgba(255,180,90,0)');
      c.fillStyle = ray; for (const [a0, a1, b0, b1] of [[330, 385, 560, 700], [420, 445, 720, 775]]) { c.beginPath(); c.moveTo(X(a0), Y(-10)); c.lineTo(X(a1), Y(-10)); c.lineTo(X(b1), Y(410)); c.lineTo(X(b0), Y(410)); c.fill(); } c.filter = 'none';
      c.restore();
      /* le halo : les couleurs sur les battants, les murs tout proches et le rebord */
      const halo = document.createElement('canvas'); halo.width = l; halo.height = h; const a = halo.getContext('2d');
      a.filter = 'blur(' + (h * 0.045).toFixed(1) + 'px) saturate(1.9) brightness(1.15)';
      a.drawImage(V, X(215), Y(-30), X(760), Y(490)); a.drawImage(V, X(270), Y(392), X(660), Y(105)); a.filter = 'none';
      a.globalCompositeOperation = 'destination-in'; a.fillStyle = rond(a, 340, 120, 760, [[0, '#000'], [0.45, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,.22)']]); a.fillRect(0, 0, l, h);
      c.save(); c.beginPath(); c.rect(0, 0, l, h); ouverture(); c.clip('evenodd'); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.5; c.drawImage(halo, 0, 0);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; c.fillStyle = rond(c, 360, 415, 300, [[0, 'rgba(120,70,20,.5)'], [1, 'rgba(120,70,20,0)']]); c.fillRect(0, Y(395), l, Y(70)); c.restore();
      t.naturalWidth = l; t.naturalHeight = h; return t;
    },
    outil: { id: 'fenetre', nom: 'Rouvrir la fenêtre', icone: '<path d="M4 4h6v16H4zM20 4h-6v16h6zM4 12h6M14 12h6"/>', action: () => L.poser(false), visible: () => L.installe }
  };
})(window);

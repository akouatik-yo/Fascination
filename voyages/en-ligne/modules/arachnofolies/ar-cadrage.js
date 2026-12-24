// Arachnofolies — cadrage commun des photos de décor (portrait comme paysage).
// Le moteur cadrait toute photo comme un bandeau net au milieu, prolongé en haut et en bas par la même image floue : excellent pour
// une bande 3:1, mais à 390 px de large un décor 3:2 devenait une bouillie. Ici : on recadre la photo à la forme de l'écran (« cover »,
// autour du point d'intérêt IMAGES_AR.focus[id], par défaut le centre, là où la toile est dessinée) tant que le recadrage ne force pas à
// agrandir la photo de plus de 45 % ; au-delà (bande 3:1 de l'image d'origine), on garde le cadrage du moteur.
// Le moteur appelle la fonction globale arCadrerPhoto(img, w, h) à chaque image : on la remplace sans toucher à ar-moteur.js.
// Même fichier : le calage des légendes de la planche des glandes sur l'image générée (IMAGES_AR.glandesLegendes, lu depuis
// images/glandes-legendes.json par construire.mjs ; sans image ou sans calage, les fiches gardent leur schéma dessiné).
'use strict';
(() => {
  const origine = typeof arCadrerPhoto === 'function' ? arCadrerPhoto : null;
  if (!origine) return;
  const focusDe = (img) => {
    const I = (typeof IMAGES_AR !== 'undefined' && IMAGES_AR) || window.IMAGES_AR; if (!I || !I.fonds) return [0.5, 0.5];
    for (const id in I.fonds) if (I.fonds[id] === img.src) return (I.focus && I.focus[id]) || [0.5, 0.5];
    return [0.5, 0.5];
  };
  window.arCadrerPhoto = function (img, w, h) {
    if (!img || !img.naturalWidth) return img;
    if (img._arBufferC && img._arRatioC === w / h) return img._arBufferC;
    const f = Math.min(1.3, 1750 / Math.max(w, h)), X = Math.ceil(w * f), Y = Math.ceil(h * f);
    const nw = img.naturalWidth, nh = img.naturalHeight, ar = w / h;
    let sw, sh; if (nw / nh > ar) { sh = nh; sw = nh * ar; } else { sw = nw; sh = nw / ar; }
    if (X / sw > 1.45) return origine(img, w, h); // photo trop étroite pour ce cadre : cadrage d'origine (bandeau + prolongement)
    const [fx, fy] = focusDe(img), sx = Math.max(0, Math.min(nw - sw, fx * nw - sw / 2)), sy = Math.max(0, Math.min(nh - sh, fy * nh - sh / 2));
    const b = document.createElement('canvas'); b.width = X; b.height = Y;
    const q = b.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, sx, sy, sw, sh, 0, 0, X, Y);
    // léger vignetage (bords et bas assombris) : la toile claire ressort sur un décor doré, et le bas (tiroirs, légendes) reste lisible
    const g = q.createRadialGradient(X * .5, Y * .46, Math.min(X, Y) * .28, X * .5, Y * .5, Math.hypot(X, Y) * .62);
    g.addColorStop(0, 'rgba(8,16,12,0)'); g.addColorStop(1, 'rgba(8,16,12,.42)'); q.fillStyle = g; q.fillRect(0, 0, X, Y);
    const g2 = q.createLinearGradient(0, Y * .55, 0, Y); g2.addColorStop(0, 'rgba(8,16,12,0)'); g2.addColorStop(1, 'rgba(8,16,12,.28)'); q.fillStyle = g2; q.fillRect(0, 0, X, Y);
    img._arBufferC = b; img._arRatioC = w / h; return b;
  };

  // calage des légendes de la planche des glandes. FICHES.glandesLegendes est le tableau que lit la fiche (`calibre` active les traits et
  // les textes posés par le code). Deux dispositions selon la largeur du canevas de la fiche (#ar-planche) : à plat (≥ 480 px) les étiquettes
  // sont dans les coins crème de l'image ; sur téléphone, le canevas est presque carré et l'image laisse des marges en haut et en bas.
  // La vignette de la liste (96 × 72 px) n'a pas de #ar-planche : elle garde l'image seule.
  try {
    const I = (typeof IMAGES_AR !== 'undefined' && IMAGES_AR) || window.IMAGES_AR, F = typeof FICHES !== 'undefined' ? FICHES : null, C = I && I.glandesLegendes;
    if (I && F && F.glandesLegendes && C && C.points && I.glandes && I.glandes !== 'data:,') {
      const cible = F.glandesLegendes, mise = () => { const el = document.getElementById('ar-planche'); return el && el.clientWidth < 480 ? C.etroit : C.large; };
      Object.defineProperty(cible, 'calibre', { configurable: true, get: () => !!document.getElementById('ar-planche') });
      for (const L of cible) {
        const nom = L.nom, pt = C.points[nom]; if (!pt) continue;
        for (const k of ['x', 'y']) Object.defineProperty(L, k, { configurable: true, get: () => pt[k] });
        for (const k of ['tx', 'ty']) Object.defineProperty(L, k, { configurable: true, get: () => { const m = mise()[nom]; return m ? m[k] : pt[k === 'tx' ? 'x' : 'y']; } });
      }
    }
  } catch (e) { console.warn('[cadrage] glandes', e); }
})();

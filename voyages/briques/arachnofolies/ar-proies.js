/* Arachnofolies — proies : fourmis cuites de la Fourmilière (briques/insectes : fo-sprites, huit phases de marche en trépieds)
   et insectes détourés des planches « petits » et « grands » (images de la Fourmilière), à la bonne échelle ; la proie engluée se
   débat (pattes de la fourmi qui s'agitent, corps qui tremble, ailes en flou). Référence les briques : aucune copie des sprites.
   ARPROIES.dessiner(ctx, type, x, y, s, ang, t, o) → true si le type est pris en charge (repli : dessin à la main de ar-nappes.js).
   Repère d'appel : x, y en pixels, s = pixels par millimètre, ang = cap (le corps pointe vers +x), t = secondes. */
const ARPROIES = (function () {
  'use strict';
  const TAU = Math.PI * 2;
  // étendue (tête à abdomen, pattes et antennes comprises) en millimètres, et objet de planche : [planche, indice]
  const OBJ = {
    moucheron: { p: 'petits', i: 11, mm: 5.5 }, mouche: { p: 'grands', i: 15, mm: 11 },
    carabe: { p: 'grands', i: 0, mm: 11 }, cloporte: { p: 'grands', i: 2, mm: 9 }, criquet: { p: 'grands', i: 10, mm: 13 },
  };
  const FOURMI_MM = 6; // longueur du corps (Lasius niger : 3 à 5 mm, avec les antennes 6)
  let planches = null, fourmis = null, essaye = false;
  function init() {
    if (essaye) return; essaye = true;
    try {
      const I = (typeof IMAGES_AR !== 'undefined' && IMAGES_AR) || null, P = I && I.planches;
      if (P) { planches = {}; for (const k of Object.keys(P.images)) { const im = new Image(); im.decoding = 'async'; im.src = P.images[k]; planches[k] = { im, rects: P.rects[k] }; } }
      if (typeof INSECTES_F !== 'undefined' && typeof FOU !== 'undefined') fourmis = INSECTES_F.fourmis('lasius-niger', { F: 128 });
    } catch (e) { planches = planches || null; }
  }
  const prete = (pl) => pl && pl.im.complete && pl.im.naturalWidth > 0;
  // voile de soie par-dessus la proie (empaquetée)
  function soie(ctx, long, larg) {
    const g = ctx.createRadialGradient(-long * 0.1, -larg * 0.2, 0, 0, 0, long * 0.6);
    g.addColorStop(0, 'rgba(255,255,250,0.9)'); g.addColorStop(1, 'rgba(205,205,195,0.6)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, long * 0.5, larg * 0.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 0.12;
    for (let i = 0; i < 9; i++) { const xx = -long * 0.43 + i * long * 0.108; ctx.beginPath(); ctx.moveTo(xx, -larg * 0.47); ctx.lineTo(xx + long * 0.06, larg * 0.47); ctx.stroke(); }
  }
  function dessiner(ctx, type, x, y, s, ang, t, o) {
    o = o || {}; init();
    const marche = o.marche || 0, debat = o.debat ? 1 : 0, vol = (o.ailes || 0) > 0.5;
    if (type === 'fourmi') {
      if (!fourmis) return false;
      // marche libre : trépieds au rythme de la marche ; collée : pattes qui s'agitent par saccades ; immobile : une pose
      const phase = marche > 0.6 ? t * 2.4 + (marche > 0.99 && o.emmaillote == null ? Math.sin(t * 7) * 0.12 : 0) : marche > 0.05 ? t * 0.7 : 0.1;
      const L = FOURMI_MM * s, tr = o.emmaillote ? 0 : (marche > 0.99 ? Math.sin(t * 17) * 0.05 : 0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + tr);
      fourmis.dessiner(ctx, 0, 0, L, 0, phase, { vue: 'dessus' }); ctx.restore();
      if (o.emmaillote) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); ctx.globalAlpha *= 0.82; soie(ctx, o.long || 7, o.larg || 3); ctx.restore(); }
      return true;
    }
    const d = OBJ[type]; if (!d || !planches) return false;
    const pl = planches[d.p]; if (!prete(pl)) return false;
    const r = pl.rects[d.i], W = pl.im.naturalWidth, H = pl.im.naturalHeight, sx = r[0] * W, sy = r[1] * H, sw = (r[2] - r[0]) * W, sh = (r[3] - r[1]) * H;
    const k = d.mm * s / Math.max(sw, sh);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
    // proie qui se débat : tremblement et petits coups de rein ; en vol : ailes en flou
    const agit = Math.max(marche, debat);
    if (agit > 0) { ctx.rotate(Math.sin(t * 15 + x) * 0.09 * agit + Math.sin(t * 6.3) * 0.05 * agit); const q = 1 + Math.sin(t * 22) * 0.012 * agit; ctx.scale(q, 1 / q); }
    if (vol && !o.emmaillote && (type === 'mouche' || type === 'moucheron')) {
      const f = Math.abs(Math.sin(t * 160)); ctx.fillStyle = 'rgba(225,235,245,' + (0.1 + 0.14 * f) + ')';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * d.mm * s * 0.3, d.mm * s * 0.02, d.mm * s * (0.12 + 0.06 * f), d.mm * s * 0.07, sd * 0.5, 0, TAU); ctx.fill(); }
    }
    ctx.drawImage(pl.im, sx, sy, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k);
    ctx.restore();
    if (o.emmaillote) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); ctx.globalAlpha *= 0.8; soie(ctx, o.long || d.mm * 0.8, o.larg || d.mm * 0.45); ctx.restore(); }
    return true;
  }
  return { dessiner, OBJ, FOURMI_MM };
})();

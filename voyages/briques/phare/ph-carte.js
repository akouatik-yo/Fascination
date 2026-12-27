/* Le phare — la carte postale : la nuit telle qu'on la voit, les derniers éclats encore là, un bord blanc et un timbre dessiné.
   PH.carte.faire() → montre la carte · composer() → la toile · garder() → PNG. */
'use strict';
if (typeof document !== 'undefined') {
(function () {
  const L = PH.lumiere, M = PH.mer, B = PH.bateau, TAU = Math.PI * 2;
  const eclats = [];                                  // les endroits où la lumière a insisté, du plus récent au plus ancien
  let pose = 0, dernier = null;
  PH.ecouter('pas', (dt) => { const P = PH.phare; if (P.guide && M.vise && !(PH.film && PH.film.actif)) { pose += dt; if (pose > 0.6) dernier = P.azimut; } else { if (dernier !== null && !eclats.some((a) => Math.abs(PH.angle(a - dernier)) < 0.5)) { eclats.unshift(dernier); eclats.length = Math.min(eclats.length, 4); } dernier = null; pose = 0; } });

  /* trois poses de la même vue, superposées en gardant le plus clair : plusieurs éclats visibles ensemble */
  function* poses(toile) {
    const P = PH.phare, x = toile.getContext('2d'), az = P.azimut, dose = L.dose.slice(), w = toile.width, h = toile.height;
    const vers = (bx, bz) => Math.atan2(bx - P.x, -(bz - P.z));
    const liste = [az], garde = PH.vue === 'mer' ? L.garder(PH.gl) : null;
    for (const a of [vers(B.x, B.z), ...eclats, az + 2.2, az - 2.2]) if (liste.length < 3 && liste.every((b) => Math.abs(PH.angle(a - b)) > 0.9)) liste.push(a);
    for (let n = 0; n < liste.length; n++) {
      const a = liste[n]; P.azimut = PH.angle(a);
      for (let i = 0; i < L.N; i++) { const d = ((a - (i + 0.5) / L.N * TAU) % TAU + TAU) % TAU; L.dose[i] = Math.max(dose[i], d < 1.1 ? 0.85 * (1 - d / 1.1) : 0); }
      /* huit images hors écran, une par trame : le temps que les bords se lissent */
      L.sale = true; PH.sansEcran = true; for (let k = 0; k < 8; k++) { M.rendre(); yield; } PH.sansEcran = false; L.montrer(PH.gl);
      x.globalCompositeOperation = n ? 'lighten' : 'source-over'; x.globalAlpha = n ? 0.92 : 1; x.drawImage(PH.toile, 0, 0, w, h);
      if (garde) L.montrer(PH.gl, garde); else PH.peindre(); /* l'écran, lui, ne change pas */
    }
    P.azimut = az; L.dose.set(dose); L.sale = true; if (garde) L.remettre(PH.gl); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  }

  function timbre(dest, X, Y, w, h) {
    /* sur sa propre feuille, pour que les dents ne trouent pas la carte */
    const f0 = document.createElement('canvas'), bord = 8; f0.width = w + 2 * bord; f0.height = h + 2 * bord; const x = f0.getContext('2d'); x.translate(bord, bord);
    x.fillStyle = '#f3ead6'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-out'; const r = 6;
    for (let i = 0; i <= 9; i++) { for (const yy of [0, h]) { x.beginPath(); x.arc(i * w / 9, yy, r, 0, TAU); x.fill(); } }
    for (let i = 1; i < 12; i++) { for (const xx of [0, w]) { x.beginPath(); x.arc(xx, i * h / 12, r, 0, TAU); x.fill(); } }
    x.globalCompositeOperation = 'source-over';
    const m = 13, g = x.createLinearGradient(0, m, 0, h - m); g.addColorStop(0, '#132b39'); g.addColorStop(1, '#24555a'); x.fillStyle = g; x.fillRect(m, m, w - 2 * m, h - 2 * m);
    x.save(); x.beginPath(); x.rect(m, m, w - 2 * m, h - 2 * m); x.clip();
    const cx = w * 0.52, cy = h * 0.30;
    const f = x.createLinearGradient(cx, cy, 0, cy); f.addColorStop(0, 'rgba(255,224,150,.95)'); f.addColorStop(1, 'rgba(255,224,150,0)'); x.fillStyle = f; x.beginPath(); x.moveTo(cx, cy - 4); x.lineTo(0, cy - 30); x.lineTo(0, cy + 16); x.lineTo(cx, cy + 4); x.fill();
    x.fillStyle = '#0d1a1f'; x.beginPath(); x.moveTo(m, h * 0.78); x.quadraticCurveTo(w * 0.3, h * 0.66, w * 0.52, h * 0.70); x.quadraticCurveTo(w * 0.72, h * 0.64, w - m, h * 0.76); x.lineTo(w - m, h); x.lineTo(m, h); x.fill();
    x.fillStyle = '#ece0c4'; x.beginPath(); x.moveTo(cx - 15, h * 0.71); x.lineTo(cx - 8, cy + 9); x.lineTo(cx + 8, cy + 9); x.lineTo(cx + 15, h * 0.71); x.fill();
    x.fillStyle = '#a63a2c'; for (const k of [0.43, 0.57]) { const y = h * k, d = 8 + 7 * (y - cy - 9) / (h * 0.71 - cy - 9); x.fillRect(cx - d, y, 2 * d, h * 0.055); }
    x.fillStyle = '#0d1a1f'; x.fillRect(cx - 11, cy + 5, 22, 5); x.fillStyle = '#ffdc8a'; x.fillRect(cx - 7, cy - 7, 14, 12); x.fillStyle = '#3f6a5c'; x.beginPath(); x.arc(cx, cy - 7, 9, Math.PI, 0); x.fill();
    x.strokeStyle = 'rgba(190,225,220,.55)'; x.lineWidth = 1.6; for (let k = 0; k < 4; k++) { const y = h * 0.80 + k * 9; x.beginPath(); for (let u = m; u <= w - m; u += 4) x.lineTo(u, y + Math.sin(u * 0.13 + k * 2) * 2.4); x.stroke(); }
    x.restore();
    dest.save(); dest.translate(X + w / 2, Y + h / 2); dest.rotate(0.035); dest.shadowColor = 'rgba(0,0,0,.45)'; dest.shadowBlur = 16; dest.shadowOffsetY = 5; dest.drawImage(f0, -f0.width / 2, -f0.height / 2); dest.restore();
  }
  function cachet(x, cx, cy) {
    x.save(); x.translate(cx, cy); x.rotate(-0.22); x.strokeStyle = x.fillStyle = 'rgba(232,222,196,.72)'; x.lineWidth = 2.4;
    for (const r of [58, 42]) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }
    x.font = '600 13px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tour = 'LA NUIT · LE PHARE · ', n = tour.length; for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * TAU); x.fillText(tour[i], 0, -50); x.restore(); }
    const d = new Date(); x.font = '600 17px Georgia, serif'; x.fillText(String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0'), 0, -7); x.fillText(String(d.getFullYear()), 0, 14);
    for (let k = 0; k < 4; k++) { x.beginPath(); for (let u = 62; u <= 190; u += 4) x.lineTo(u, -24 + k * 16 + Math.sin(u * 0.09) * 4); x.stroke(); }
    x.restore();
  }
  /* la carte se compose en une dizaine d'images au lieu d'un seul arrêt */
  const composer = () => PH.dUnTrait(composerPas());
  function* composerPas() {
    const W = 1800, bord = 54, pied = 118;
    const src = document.createElement('canvas'); src.width = PH.l; src.height = PH.h; yield* poses(src);
    const iw = W - 2 * bord, ih = Math.round(iw * Math.min(0.66, Math.max(0.5, src.height / src.width))), c = document.createElement('canvas'); c.width = W; c.height = ih + bord + pied;
    const x = c.getContext('2d'); x.fillStyle = '#f4efe2'; x.fillRect(0, 0, W, c.height);
    /* le grain du papier */
    const g = PH.graine(12); x.fillStyle = 'rgba(120,100,70,.10)'; for (let i = 0; i < 9000; i++) { if (i % 2250 === 2249) yield; x.fillRect(g() * W, g() * c.height, 1 + g() * 2, 1); }
    const k = Math.max(iw / src.width, ih / src.height), sw = iw / k, sh = ih / k; x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, bord, bord, iw, ih);
    x.strokeStyle = 'rgba(60,45,25,.35)'; x.lineWidth = 2; x.strokeRect(bord, bord, iw, ih);
    yield;
    timbre(x, W - bord - 196, bord + 26, 160, 208); yield; cachet(x, W - bord - 262, bord + 190);
    x.fillStyle = '#3d3124'; x.textBaseline = 'middle'; x.font = 'italic 46px Georgia, serif'; x.fillText('Le phare aux trois ombres', bord + 6, c.height - pied / 2 + 2);
    x.textAlign = 'right'; x.font = '26px Georgia, serif'; x.fillStyle = '#7a684e'; x.fillText('Carte postale de la nuit', W - bord - 6, c.height - pied / 2 + 4); x.textAlign = 'left';
    return c;
  }

  let boite = null, toile = null;
  function fermer() { if (boite) boite.remove(); boite = null; PH.pause = false; }
  function garder(c) {
    c = c || toile; if (!c) return Promise.resolve(false);
    return new Promise((ok) => c.toBlob((b) => { if (!b) { PH.ui.mot('La carte n’a pas pu être faite.'); return ok(false); }
      if (window.SOCLE && window.SOCLE.exporter) { window.SOCLE.exporter(b, 'le-phare.png', 'image/png'); return ok(true); }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'le-phare.png'; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); ok(true); }, 'image/png'));
  }
  let enCours = false;
  async function faire() {
    if (boite || enCours) return; enCours = true;
    if (PH.film && PH.film.actif) PH.film.rendreLaMain();
    PH.pause = true;
    try { const g = composerPas(); let r; while (!(r = g.next()).done) await PH.trame(); toile = r.value; } finally { enCours = false; PH.pause = false; PH.sansEcran = false; }
    boite = document.createElement('div'); boite.id = 'ph-carte';
    toile.setAttribute('aria-label', 'La carte postale'); boite.append(toile);
    const rang = document.createElement('div'); boite.append(rang);
    for (const [texte, f] of [['Garder la carte', () => garder(toile)], ['Fermer', fermer]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = texte; PH.appui(b, f); rang.append(b); }
    document.body.append(boite);
  }
  PH.carte = { faire, composer, garder, fermer };
})();
}

/* L'Auberge · la main (AU.m3.gestes) et la caméra (AU.m3.regard) : tourner autour d'un point, se rapprocher à deux doigts,
   voler d'une vue à l'autre. Un toucher bref appelle toucher(x, y). */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {}), V = m3.V;
  const adoucir = (t) => t * t * t * (t * (6 * t - 15) + 10);
  /* M : moteur ; o : { bornes: { dist:[a, b], haut:[a, b], tour:[a, b] }, contraindre(vue) } ; vue : { oeil, cible, tx, ty, droit } */
  m3.regard = function (M, o) {
    let v = null, vol = null; const R = { orbite: null, enVol: () => !!vol };
    const copie = (a) => ({ oeil: a.oeil.slice(), cible: a.cible.slice(), tx: a.tx, ty: a.ty, droit: a.droit ? 1 : 0, pres: a.pres, loin: a.loin });
    const poser = (a) => { v = copie(a); M.camera(v); };
    R.vue = () => v;
    R.poser = (a) => { vol = null; poser(a); };
    /* vol : la position tourne autour des cibles, ou passe par `via` (une liste de points) */
    R.aller = (a, duree, fini) => { if (!v || !(duree > 0)) { R.poser(a); fini && fini(); return; } vol = { de: copie(v), a: copie(a), via: a.via || null, t: 0, d: duree, fini }; };
    R.image = (dt) => {
      if (!vol) return false; vol.t = Math.min(1, vol.t + dt / vol.d); const e = adoucir(vol.t), p = [vol.de.oeil, ...(vol.via || []), vol.a.oeil];
      let oe; if (p.length === 2) {
        const c = V.mix(vol.de.cible, vol.a.cible, e), r0 = V.sub(p[0], vol.de.cible), r1 = V.sub(p[1], vol.a.cible), l0 = V.len(r0), l1 = V.len(r1), d = V.norm(V.mix(V.norm(r0), V.norm(r1), e)); oe = V.add(c, V.mul(d, l0 + (l1 - l0) * e));
      } else { let q = p; while (q.length > 1) q = q.slice(1).map((b, i) => V.mix(q[i], b, e)); oe = q[0]; }
      v = { oeil: oe, cible: V.mix(vol.de.cible, vol.a.cible, e), tx: vol.de.tx + (vol.a.tx - vol.de.tx) * e, ty: vol.de.ty + (vol.a.ty - vol.de.ty) * e, droit: vol.t < 1 ? 0 : vol.a.droit, pres: vol.a.pres, loin: vol.a.loin };
      if (vol.de.droit && vol.a.droit) v.droit = 1; M.camera(v); if (vol.t >= 1) { const f = vol.fini; vol = null; f && f(); } return true;
    };
    R.tourner = (da, dh, k) => {
      if (!v) return; const b = o.bornes || {}, r = V.sub(v.oeil, v.cible); let d = V.len(r) * (k || 1), a = Math.atan2(r[1], r[0]) + da, h = Math.asin(Math.max(-1, Math.min(1, r[2] / V.len(r)))) + dh;
      if (b.dist) d = Math.max(b.dist[0], Math.min(b.dist[1], d)); if (b.haut) h = Math.max(b.haut[0], Math.min(b.haut[1], h));
      if (b.tour) { const m = -Math.PI / 2; let q = a - m; q = Math.atan2(Math.sin(q), Math.cos(q)); a = m + Math.max(b.tour[0], Math.min(b.tour[1], q)); }
      v = copie(v); v.droit = 0; v.oeil = V.add(v.cible, [d * Math.cos(h) * Math.cos(a), d * Math.cos(h) * Math.sin(a), d * Math.sin(h)]); if (o.contraindre) o.contraindre(v); M.camera(v);
    };
    return R;
  };
  /* f : { debut(), glisser(dx, dy, x, y), pincer(k, dx, dy), fin(), toucher(x, y), saisir(x, y) → bool, tirer(x, y), lacher(x, y) } */
  m3.gestes = function (hote, f) {
    const P = new Map(); let bouge = 0, t0 = 0, multi = false, saisi = false; const ici = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const bas = (e) => { if (e.target.closest && e.target.closest('button,input,a')) return; const p = ici(e); if (hote.setPointerCapture) try { hote.setPointerCapture(e.pointerId); } catch (_) { /* */ } P.set(e.pointerId, p); if (P.size === 1) { bouge = 0; t0 = e.timeStamp; multi = false; saisi = !!(f.saisir && f.saisir(p[0], p[1])); f.debut && f.debut(); } else { multi = true; if (saisi) { saisi = false; f.lacher && f.lacher(null); } } };
    const mv = (e) => {
      const a = P.get(e.pointerId); if (!a) return; const p = ici(e), dx = p[0] - a[0], dy = p[1] - a[1];
      if (P.size === 1) { bouge += Math.hypot(dx, dy); if (saisi) f.tirer && f.tirer(p[0], p[1]); else if (bouge > 7) f.glisser && f.glisser(dx, dy, p[0], p[1]); }
      else { const o = [...P.entries()].find((q) => q[0] !== e.pointerId)[1], d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); f.pincer && f.pincer(d1 / Math.max(20, d0), dx / 2, dy / 2); }
      P.set(e.pointerId, p);
    };
    const haut = (e) => { if (!P.has(e.pointerId)) return; const p = ici(e); P.delete(e.pointerId); if (!P.size) { const annule = e.type === 'pointercancel'; if (saisi) { saisi = false; f.lacher && f.lacher(annule ? null : p[0], p[1]); } if (!annule && !multi && bouge < 9 && e.timeStamp - t0 < 600) f.toucher && f.toucher(p[0], p[1]); f.fin && f.fin(); } };
    const roue = (e) => { e.preventDefault(); f.pincer && f.pincer(Math.exp(-e.deltaY * 0.0012), 0, 0); };
    hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', mv); hote.addEventListener('pointerup', haut); hote.addEventListener('pointercancel', haut); hote.addEventListener('wheel', roue, { passive: false });
    return { detruire() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', mv); hote.removeEventListener('pointerup', haut); hote.removeEventListener('pointercancel', haut); hote.removeEventListener('wheel', roue); } };
  };
  /* calque de traits et d'étiquettes par-dessus la scène (cotes, rayons) : dessin(c, ecran) est rappelé quand la caméra bouge */
  m3.calque = function (hote, M, dessin) {
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .5s'; hote.appendChild(cv); let vu = false, cle = '';
    return {
      montrer(o) { vu = o; cv.style.opacity = o ? 1 : 0; cle = ''; }, visible: () => vu,
      image(supp) { if (!vu) return; const d = M.dims(), k = Math.min(2, d[2]), c0 = M.cam(), n = JSON.stringify([c0, d[0], d[1], supp]); if (n === cle) return; cle = n; const w = Math.round(d[0] * k), h = Math.round(d[1] * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, d[0], d[1]); dessin(c, M.ecran, d[0], d[1]); },
      detruire() { cv.remove(); }
    };
  };
  /* étiquette sur un cartouche sombre */
  m3.etiquette = function (c, texte, x, y, o) {
    o = o || {}; c.font = (o.gras ? '700 ' : '') + (o.taille || 14) + "px 'Voyages Serif', Georgia, serif"; const w = c.measureText(texte).width + 16, h = (o.taille || 14) + 10; let x0 = o.ancre === 'g' ? x : o.ancre === 'd' ? x - w : x - w / 2; const L = c.canvas.clientWidth; if (L && o.libre == null) x0 = Math.max(4, Math.min(L - w - 4, x0));
    c.fillStyle = 'rgba(24,14,9,.82)'; c.strokeStyle = o.bord || 'rgba(226,186,116,.7)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x0, y - h / 2, w, h, h / 2); c.fill(); c.stroke(); c.fillStyle = o.encre || '#f6e8cc'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(texte, x0 + 8, y + 1);
  };
})(window.AU);

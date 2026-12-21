/* L'Eau — BOUCHONS de « La plage » et du « Bassin », en attendant le rendu (agent B), les lieux (agent D) et le noyau de houle (agent A).
   Ce fichier se retire de index.html dès que les vrais espaces s'inscrivent (un espace non bouchon sous le même identifiant remplace celui-ci).
   Un bouchon dessine un décor immobile en 2D et dit franchement qu'il est en préparation ; il n'invente aucune physique. */
(function (g) {
  'use strict';
  function decor(ctx, id) {
    const { hote, EAU } = ctx, ui = EAU.ui;
    const cv = ui.h('canvas', 'eau-cv'); hote.appendChild(cv);
    const c = cv.getContext('2d'); let ech = 1, t = 0;
    const msg = ui.h('div', 'eau-bientot', '<b>' + (id === 'plage' ? 'La plage' : 'Le bassin') + '</b><span>En préparation : ' + (id === 'plage' ? 'les belles vagues, les lieux célèbres et leur fond à sculpter.' : 'le long canal vu de profil, ses vagues et ses tsunamis.') + '</span>'); hote.appendChild(msg);
    function dessin(dt) {
      t += dt; const r = hote.getBoundingClientRect(), w = Math.max(2, Math.round(r.width * ech)), h = Math.max(2, Math.round(r.height * ech));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      if (id === 'plage') {
        const ciel = c.createLinearGradient(0, 0, 0, h * 0.5); ciel.addColorStop(0, '#6fb4de'); ciel.addColorStop(1, '#d9eef3'); c.fillStyle = ciel; c.fillRect(0, 0, w, h);
        const mer = c.createLinearGradient(0, h * 0.42, 0, h * 0.8); mer.addColorStop(0, '#2f9fb3'); mer.addColorStop(0.7, '#62d0c8'); mer.addColorStop(1, '#bff0e6'); c.fillStyle = mer; c.fillRect(0, h * 0.42, w, h * 0.4);
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2 * ech;
        for (let k = 0; k < 6; k++) { const y = h * (0.5 + k * 0.05) + Math.sin(t * 0.8 + k) * 3 * ech; c.beginPath(); for (let x = 0; x <= w; x += 12 * ech) { const yy = y + Math.sin(x * 0.01 + t + k * 2) * 4 * ech; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
        c.fillStyle = '#efe3c8'; c.fillRect(0, h * 0.8, w, h * 0.2);
      } else {
        c.fillStyle = '#0b1a24'; c.fillRect(0, 0, w, h);
        const y0 = h * 0.45, bas = h * 0.78; c.fillStyle = '#6a5a44'; c.fillRect(0, bas, w, h - bas);
        const eau = c.createLinearGradient(0, y0, 0, bas); eau.addColorStop(0, 'rgba(120,220,225,.85)'); eau.addColorStop(1, 'rgba(18,90,120,.95)'); c.fillStyle = eau;
        c.beginPath(); c.moveTo(0, bas); for (let x = 0; x <= w; x += 8 * ech) c.lineTo(x, y0 + Math.sin(x * 0.012 - t * 1.6) * 10 * ech); c.lineTo(w, bas); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = ech; for (let x = 0; x < w; x += w / 20) { c.beginPath(); c.moveTo(x, bas + 4 * ech); c.lineTo(x, bas + (x % (w / 4) < 1 ? 16 : 9) * ech); c.stroke(); }
      }
    }
    return {
      image: dessin, qualite(q) { ech = Math.min(1, q.echelle || 1); }, panneau() {},
      lieux: id === 'plage' ? [{ id: 'lagon', nom: 'Lagon tropical', note: 'Ouverture du module.' }] : [], ouvrirLieu() {},
      detruire() { cv.remove(); msg.remove(); }
    };
  }
  const ICO = {
    plage: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 20c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1" opacity=".55"/><circle cx="17" cy="6" r="2.4"/></svg>',
    bassin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>'
  };
  const liste = (window.EAU_ESPACES = window.EAU_ESPACES || []);
  liste.push({ id: 'plage', nom: 'La plage', court: 'Plage', resume: 'Les belles vagues et les lieux célèbres.', icone: ICO.plage, bouchon: true, creer: (c) => decor(c, 'plage') });
  liste.push({ id: 'bassin', nom: 'Le bassin', court: 'Bassin', resume: 'Une vague vue de profil, comme dans un laboratoire.', icone: ICO.bassin, bouchon: true, creer: (c) => decor(c, 'bassin') });
})(typeof window !== 'undefined' ? window : globalThis);

/* Le Cristal · le flocon : la coupe du ciel (agent A). Un instrument dessiné au doigt, fermé au départ.
   En haut, deux courbes : la température (ambre) et la vapeur (bleu), du sommet du nuage au sol. Le doigt prend la plus
   proche et la redessine. En bas, le ruban des couches : y glisser choisit un passage, dont la glace s'éclaire.
   c = CR.floconCiel.creer(hote, ctx, K, { changer(meteo, de, a), choisir(a, b) | choisir(null) }) */
(function (CR) {
  'use strict';
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  const AMBRE = '#ffc07a', BLEU = '#8ecbff', TEINTE = { plaque: '#54688f', secteurs: '#5c86b8', etoile: '#8fb9e6', fougere: '#d3e8ff', colonnes: '#6b5560' };
  const NOM = { plaque: 'plaque', secteurs: 'secteurs', etoile: 'étoile', fougere: 'fougère', colonnes: 'colonnes' };
  const T0 = 0, T1 = -22, V1 = 72;

  CR.floconCiel = {
    NOM,
    /* remplace la portion [a, b] d'une courbe par deux points ; le reste ne bouge pas, au millième près */
    poser(pts, a, va, b, vb) {
      const lire = (f) => { if (f <= pts[0].t) return pts[0].v; for (let i = 1; i < pts.length; i++) if (f <= pts[i].t) { const p = pts[i - 1], q = pts[i]; return p.v + (q.v - p.v) * (f - p.t) / Math.max(1e-9, q.t - p.t); } return pts[pts.length - 1].v; };
      if (a > b) { [a, b] = [b, a]; [va, vb] = [vb, va]; }
      const g = Math.max(0, a - 0.002), d = Math.min(1, b + 0.002), vg = lire(g), vd = lire(d), l = pts.filter((p) => p.t < g || p.t > d);
      if (g > 0) l.push({ t: g, v: vg }); l.push({ t: a, v: va }); if (b > a) l.push({ t: b, v: vb }); if (d < 1) l.push({ t: d, v: vd });
      return l.sort((p, q) => p.t - q.t);
    },
    creer(hote, ctx, K, cb) {
      const N = ctx.noyau, cv = N.el('canvas', 'cr-flocon-ciel', null, { 'aria-label': 'Coupe du ciel : dessine la température et la vapeur, glisse sur le ruban du bas pour choisir un passage' });
      cv.style.cssText = 'position:absolute;display:none;touch-action:none;border-radius:16px;z-index:3'; hote.appendChild(cv);
      const c = cv.getContext('2d'); let L = 1, H = 1, k = 1, ouvert = false, meteo = null, neuve = null, phase = 0, choix = null, geste = null, courbe = 'temp', appris = 0, sale = true;
      const RUBAN = 34, HAUT = 24, x0 = 12, large = () => L - 24, bas = () => H - RUBAN - 8, xDe = (f) => x0 + f * large(), fDe = (x) => borne((x - x0) / large(), 0, 1);
      const yT = (v) => HAUT + (v - T0) / (T1 - T0) * (bas() - HAUT), yV = (v) => bas() - v / V1 * (bas() - HAUT);
      const active = () => neuve || meteo;
      const chemin = (pts, y) => { c.beginPath(); c.moveTo(xDe(0), y(pts[0].v)); for (const p of pts) c.lineTo(xDe(p.t), y(p.v)); c.lineTo(xDe(1), y(pts[pts.length - 1].v)); };
      const arrondi = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
      function peindre() {
        sale = false; const m = active(); if (!m) return;
        c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, L, H);
        const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(20,30,66,.90)'); g.addColorStop(1, 'rgba(8,12,28,.90)'); c.fillStyle = g; arrondi(0, 0, L, H, 16); c.fill();
        c.save(); c.clip();
        // le domaine que ce modèle ne sait pas faire
        const y1 = yT(K.COLONNES[1]), y2 = yT(K.COLONNES[0]); c.fillStyle = 'rgba(255,170,120,.07)'; c.fillRect(0, y1, L, y2 - y1); c.strokeStyle = 'rgba(255,190,150,.13)'; c.lineWidth = 1; c.beginPath(); for (let x = -40; x < L; x += 9) { c.moveTo(x, y2); c.lineTo(x + (y2 - y1), y1); } c.stroke();
        if (choix) { c.fillStyle = 'rgba(255,190,110,.16)'; c.fillRect(xDe(choix[0]), HAUT, xDe(choix[1]) - xDe(choix[0]), H - HAUT); }
        // la vapeur, pleine ; la température, un trait
        chemin(m.vap, yV); c.strokeStyle = BLEU; c.lineWidth = courbe === 'vap' ? 3 : 2; c.stroke(); c.lineTo(xDe(1), bas()); c.lineTo(xDe(0), bas()); c.closePath(); c.fillStyle = 'rgba(120,190,255,.16)'; c.fill();
        chemin(m.temp, yT); c.strokeStyle = AMBRE; c.lineWidth = courbe === 'temp' ? 3 : 2; c.stroke();
        // ce qui était, en pointillé, quand le passé a été changé
        if (neuve && meteo) { c.setLineDash([3, 5]); c.lineWidth = 1.3; c.globalAlpha = 0.7; chemin(meteo.temp, yT); c.strokeStyle = AMBRE; c.stroke(); chemin(meteo.vap, yV); c.strokeStyle = BLEU; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
        // le ruban : la forme que chaque couche écrit
        const yr = H - RUBAN - 2, n = Math.max(24, Math.round(large() / 5)); let av = '', de = 0; const mots = [];
        for (let i = 0; i <= n; i++) { const w = K.meteoLire(m, Math.min(1, (i + 0.5) / n)), f = i < n ? K.decrire(w.T, w.sigma) : ''; if (i < n) { c.fillStyle = TEINTE[f]; c.globalAlpha = (i + 0.5) / n <= phase ? 0.95 : 0.4; { const a = Math.round(xDe(i / n) * k) / k, b = Math.round(xDe((i + 1) / n) * k) / k; c.fillRect(a, yr, b - a, RUBAN - 8); } } if (f !== av) { if (av) mots.push([av, de, i / n]); av = f; de = i / n; } }
        c.globalAlpha = 1; c.font = '12px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif'); c.textBaseline = 'middle'; c.textAlign = 'center';
        for (const [f, a, b] of mots) { const t = NOM[f], w = xDe(b) - xDe(a); if (c.measureText(t).width + 8 < w) { c.fillStyle = (f === 'fougere' || f === 'etoile') && (a + b) / 2 <= phase ? '#101a30' : '#eef3ff'; c.fillText(t, xDe((a + b) / 2), yr + (RUBAN - 8) / 2 + 0.5); } }
        if (choix) { c.strokeStyle = AMBRE; c.lineWidth = 2; c.strokeRect(xDe(choix[0]), yr - 1, Math.max(3, xDe(choix[1]) - xDe(choix[0])), RUBAN - 6); }
        // où il en est
        const xp = xDe(phase); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xp, HAUT - 2); c.lineTo(xp, yr + RUBAN - 8); c.stroke();
        c.textAlign = 'left'; c.fillStyle = AMBRE; c.fillText('Température', 14, 13); const w1 = c.measureText('Température').width; c.fillStyle = BLEU; c.fillText('Vapeur', 26 + w1, 13);
        c.textAlign = 'right'; c.fillStyle = '#c9d4ea'; c.fillText(geste && geste.mot ? geste.mot : appris < 2 ? 'dessine son ciel · glisse sur le ruban' : 'nuage → sol', L - 14, 13);
        c.restore(); c.strokeStyle = 'rgba(170,196,240,.25)'; c.lineWidth = 1; arrondi(0.5, 0.5, L - 1, H - 1, 16); c.stroke();
      }
      const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * L / r.width, (e.clientY - r.top) * H / r.height]; };
      cv.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); if (geste) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* déjà levé */ }
        const [x, y] = local(e), f = fDe(x); appris++;
        if (y > H - RUBAN - 6) { geste = { id: e.pointerId, ruban: true, de: f, bouge: false, avant: choix }; choix = [f, f]; }
        else { const m = active(), w = K.meteoLire(m, f), dT = Math.abs(yT(w.T) - y), dV = Math.abs(yV(w.sigma) - y); if (Math.min(dT, dV) < 46 || Math.abs(dT - dV) > 20) courbe = dT <= dV ? 'temp' : 'vap'; geste = { id: e.pointerId, f, v: null, min: f, max: f, copie: JSON.parse(JSON.stringify(m)) }; tracer(f, y); }
        sale = true;
      });
      function tracer(f, y) {
        const v = courbe === 'temp' ? borne(T0 + (y - HAUT) / (bas() - HAUT) * (T1 - T0), T1, -1) : borne((bas() - y) / (bas() - HAUT) * V1, 0, V1), g = geste;
        g.copie[courbe] = CR.floconCiel.poser(g.copie[courbe], g.v == null ? f : g.f, g.v == null ? v : g.v, f, v); g.f = f; g.v = v; g.min = Math.min(g.min, f); g.max = Math.max(g.max, f);
        const w = K.meteoLire(g.copie, f); g.mot = (courbe === 'temp' ? N.nombre(v, 1).replace('-', '−') + ' °C' : 'vapeur ' + Math.round(v) + ' %') + ' : ' + NOM[K.decrire(w.T, w.sigma)]; neuve = g.copie; sale = true;
      }
      cv.addEventListener('pointermove', (e) => {
        if (!geste || e.pointerId !== geste.id) return; e.stopPropagation(); const [x, y] = local(e), f = fDe(x);
        if (geste.ruban) { choix = [Math.min(geste.de, f), Math.max(geste.de, f)]; if (choix[1] - choix[0] > 0.004) { geste.bouge = true; cb.choisir(choix[0], choix[1]); } sale = true; } else tracer(f, y);
      });
      const fin = (e) => {
        if (!geste || e.pointerId !== geste.id) return; e.stopPropagation(); const g = geste; geste = null; sale = true;
        if (g.ruban) {
          // un simple toucher prend toute la couche ; un second sur la même la relâche
          if (!g.bouge) { const m = active(), lire = (f) => { const w = K.meteoLire(m, f); return K.decrire(w.T, w.sigma); }, n = lire(g.de); let a = g.de, b = g.de; while (a > 0 && lire(a - 0.004) === n) a -= 0.004; while (b < 1 && lire(b + 0.004) === n) b += 0.004; const p = [Math.max(0, a), Math.min(1, b)]; choix = g.avant && Math.abs(g.avant[0] - p[0]) < 0.01 ? null : p; }
          if (choix) cb.choisir(choix[0], choix[1]); else cb.choisir(null);
        } else cb.changer(g.copie, Math.max(0, g.min - 0.002), g.max);
      };
      for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, fin);
      return {
        get ouvert() { return ouvert; }, hauteur: () => (ouvert ? H + 10 : 0),
        ouvrir(oui) { ouvert = !!oui; cv.style.display = ouvert ? 'block' : 'none'; if (!ouvert && choix) { choix = null; cb.choisir(null); } sale = true; },
        taille(l, h, dpr, mg) { L = Math.min(l - 16, 760); H = Math.round(borne((h - mg.haut - mg.bas) * 0.3, 128, 190)); k = Math.min(2, dpr || 1); const w = Math.round(L * k), g = Math.round(H * k); if (cv.width !== w || cv.height !== g) { cv.width = w; cv.height = g; } cv.style.width = L + 'px'; cv.style.height = H + 'px'; cv.style.left = (l - L) / 2 + 'px'; cv.style.bottom = mg.bas + 4 + 'px'; peindre(); },
        image(m, n, p) { if (m !== meteo || (!geste && n !== neuve) || Math.abs(p - phase) > 0.002) { meteo = m; if (!geste) neuve = n; phase = p; sale = true; } if (ouvert && sale) peindre(); },
        oublier() { choix = null; sale = true; }, choix: () => choix,
        detruire() { cv.remove(); }
      };
    }
  };
})(window.CR);

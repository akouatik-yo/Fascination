/* Le Mycélium — BOUCHON du moteur (Canvas 2D minimal, même API que MYC du dossier moteur/).
   Sert à développer l'interface sans attendre le moteur ; construire.mjs prend moteur/ s'il existe. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  function mul(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const PAL = { foret: ['#e8f5d0', '#7fd35a', '#3fa84a', '#bee33a'], naturel: ['#f4f0e0', '#e8a850', '#58c0b0', '#e87aa0'], reverie: ['#7fe8ff', '#b080ff', '#ffd060', '#c0ffb0'] };
  function creer(canvas, o) {
    o = o || {};
    const r = mul(o.graine || 7), ctx = canvas.getContext('2d'), ev = {};
    let W = canvas.width, H = canvas.height, t = 0, amb = o.ambiance || 'foret', duree = o.duree || 600, vit = 1, tips = [], esp = 0;
    const CS = 8, G = () => new Uint8Array(Math.ceil(W / CS) * Math.ceil(H / CS));
    let gw = Math.ceil(W / CS), grid = G(), cov = 0, fini = false;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const emit = (k, a) => (ev[k] || []).forEach((f) => f(a));
    const m = {
      semer(x, y, e) { for (let i = 0; i < 6; i++) tips.push({ x, y, a: r() * TAU, c: (e == null ? (r() * 4) | 0 : e), life: 400 + r() * 500 }); },
      nourrir() {}, tracer() {}, gratter(pts) { if (!pts) return; ctx.fillStyle = '#000'; pts.forEach((p) => ctx.fillRect(p.x - 12, p.y - 12, 24, 24)); },
      onde() {},
      pas(dt) {
        dt = Math.min(dt, 0.05) * vit; t += dt;
        const want = 0.9 / (1 + Math.exp(-(t / duree - 0.5) * 9));
        const n = Math.min(tips.length, 900), pal = PAL[amb] || PAL.foret;
        ctx.lineWidth = 0.8; ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const p = tips[i], k = 3 + ((vit * 2) | 0);
          for (let s = 0; s < k; s++) {
            const ox = p.x, oy = p.y; p.a += (r() - 0.5) * 0.5; p.x += Math.cos(p.a) * 1.6; p.y += Math.sin(p.a) * 1.6;
            if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) { p.a += Math.PI; p.x = Math.min(W, Math.max(0, p.x)); p.y = Math.min(H, Math.max(0, p.y)); }
            ctx.strokeStyle = pal[p.c % pal.length]; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y); ctx.stroke();
            const gi = (p.y / CS | 0) * gw + (p.x / CS | 0); if (!grid[gi]) { grid[gi] = 1; cov += 1; }
            if (r() < 0.004 && tips.length < 1500) tips.push({ x: p.x, y: p.y, a: p.a + (r() - 0.5) * 1.6, c: p.c, life: 400 });
          }
          if (--p.life < 0) { tips[i] = tips[tips.length - 1]; tips.pop(); }
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (cov / grid.length < want && tips.length < 40 && t > 1) m.semer(r() * W, r() * H);
        if (!fini && cov / grid.length > 0.95) { fini = true; emit('fin'); }
      },
      dessiner() {},
      regler(k, v) { if (k === 'ambiance') amb = v; else if (k === 'duree') duree = v; else if (k === 'vitesse') vit = v; },
      etat() { return { couverture: Math.min(1, cov / grid.length), t, pointes: tips.length, nNoeuds: 0, i_s: 60, qualite: 'bouchon' }; },
      redimensionner(w, h) { const img = document.createElement('canvas'); img.width = W; img.height = H; img.getContext('2d').drawImage(canvas, 0, 0); canvas.width = w; canvas.height = h; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0); W = w; H = h; },
      photo() { return new Promise((ok) => canvas.toBlob(ok, 'image/png')); },
      exporter() { return null; }, importer() {},
      sur(k, f) { (ev[k] = ev[k] || []).push(f); },
      detruire() { tips = []; },
    };
    return m;
  }
  window.MYC = window.MYC || { creer, bouchon: true };
})();

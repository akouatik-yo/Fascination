/* Voyages — briques/sable · le repli sans WebGL2 : le même sable, vu de dessus, en canevas 2D.
   Le relief est ombré (soleil rasant, couleurs des couches, sable mouillé plus sombre), les grains en vol sont
   des points, le filet un point lumineux. Le doigt agit comme dans la vue 3D. Écrit pour Voyages. */
(function () {
  'use strict';
  function creer(hote, ancien) {
    const K = window.SABLE_NOYAU(), { NX, NZ, DX, WX, WZ } = K;
    const toile = document.createElement('canvas');
    Object.assign(toile.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    if (ancien) ancien.style.display = 'none';
    hote.appendChild(toile);
    const ctx = toile.getContext('2d');
    if (!ctx) return null;
    const petit = document.createElement('canvas'); petit.width = NX; petit.height = NZ;
    const pctx = petit.getContext('2d'), img = pctx.createImageData(NX, NZ);
    const hex = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    let cadre = { x: 0, y: 0, s: 1 };
    function champ(im) {
      const S = window.SABLE.SCENES[im.scene] || window.SABLE.SCENES.dunes;
      const P = S.pal.map(hex), bed = hex(S.bed), h = im.h, a = im.a, b = im.b, d = img.data;
      const nuit = im.scene === 'archipel';
      for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
        const i = z * NX + x, xm = Math.max(0, x - 1), xp = Math.min(NX - 1, x + 1), zm = Math.max(0, z - 1), zp = Math.min(NZ - 1, z + 1);
        const gx = (h[z * NX + xp] - h[z * NX + xm]) / (2 * DX), gz = (h[zp * NX + x] - h[zm * NX + x]) / (2 * DX);
        const ombre = Math.max(0, Math.min(1, 0.55 + (gx * 0.62 + gz * 0.3) * 0.9));   // soleil à l'ouest, rasant
        const t = Math.min(0.999, a[i * 4] / 255) * 4, k = Math.floor(t), f = t - k, c0 = P[k], c1 = P[Math.min(4, k + 1)];
        const ep = Math.min(1, b[i * 2] / 255 / 0.22), eau = a[i * 4 + 3] / 255;
        let lum = (0.35 + 0.95 * ombre) * (1 - 0.45 * eau) * (nuit ? 0.55 + 0.08 * Math.max(-6, Math.min(3, h[i])) : 1);
        if (nuit && h[i] < -1) lum *= 0.25;
        for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, (bed[c] + ((c0[c] + (c1[c] - c0[c]) * f) - bed[c]) * ep) * lum);
        d[i * 4 + 3] = 255;
      }
      pctx.putImageData(img, 0, 0);
    }
    function dessiner(im) {
      const w = hote.clientWidth || innerWidth, hh = hote.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (toile.width !== Math.round(w * dpr) || toile.height !== Math.round(hh * dpr)) { toile.width = Math.round(w * dpr); toile.height = Math.round(hh * dpr); }
      const s = Math.max(toile.width / NX, toile.height / NZ);
      cadre = { x: (toile.width - NX * s) / 2, y: (toile.height - NZ * s) / 2, s, dpr };
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(petit, cadre.x, cadre.y, NX * s, NZ * s);
      const sc = s / DX, ox = cadre.x + (WX / 2) * sc, oy = cadre.y + (WZ / 2) * sc;
      ctx.fillStyle = 'rgba(255,240,215,.75)';
      const g = im.g;
      for (let n = 0; n < im.ng; n++) {
        const o = n * 12; if (g[o + 10] !== 1 && g[o + 10] !== 5) continue;
        const r = g[o + 10] === 5 ? 6 * dpr : 1.2 * dpr;
        ctx.globalAlpha = g[o + 10] === 5 ? 0.08 * g[o + 7] : 0.8;
        ctx.fillRect(ox + g[o] * sc - r / 2, oy + g[o + 2] * sc - r / 2 - Math.max(0, g[o + 1]) * sc * 0.04, r, r);
      }
      ctx.globalAlpha = 1;
      const f = im.filet;
      if (f[4] > 0) { ctx.fillStyle = 'rgba(255,230,180,.9)'; ctx.beginPath(); ctx.arc(ox + f[0] * sc, oy + f[1] * sc, 4 * dpr, 0, Math.PI * 2); ctx.fill(); }
    }
    function viser(cx, cy) {
      const r = toile.getBoundingClientRect(), d = cadre.dpr || 1;
      const px = ((cx - r.left) * d - cadre.x) / cadre.s, pz = ((cy - r.top) * d - cadre.y) / cadre.s;
      if (px < 4 || pz < 4 || px > NX - 4 || pz > NZ - 4) return null;
      return { x: px * DX - WX / 2, z: pz * DX - WZ / 2 };
    }
    return { champ, dessiner, viser, toile };
  }
  window.SABLE_REPLI = { creer };
})();

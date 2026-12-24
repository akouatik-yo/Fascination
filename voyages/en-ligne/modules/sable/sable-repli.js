/* Voyages — briques/sable · le repli sans WebGL2 : le même sable en canevas 2D.
   Dunes : vu de dessus ; le relief est ombré (soleil rasant, couleurs des couches, sable mouillé plus sombre), les
   grains en vol sont des points, le filet un point lumineux. Archipel : vu de côté ; les plateaux inclinés avec le
   profil de leur sable, les chaînes, le mât, la coupe de la vitrine, les grains. Le doigt agit comme dans la vue 3D.
   Écrit pour Voyages. */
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
    /* ── l'Archipel suspendu, vu de côté ── */
    const SU = window.SABLE_SUSPENDU ? window.SABLE_SUSPENDU() : null;
    let dernierS = null, cadreS = null, imgB = null, petitB = null;
    if (SU) { petitB = document.createElement('canvas'); petitB.width = SU.BASSIN.NX; petitB.height = SU.BASSIN.NY; imgB = petitB.getContext('2d').createImageData(SU.BASSIN.NX, SU.BASSIN.NY); }
    function champSuspendu(im) {
      const { NX: bw, NY: bh } = SU.BASSIN, d = imgB.data, b = im.bassin;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = (y * bw + x) * 4, o = ((bh - 1 - y) * bw + x) * 4, sable = b[i] + b[i + 1] + b[i + 2] > 0, w = 1 - 0.4 * b[i + 3] / 255;
        d[o] = sable ? b[i] * w : 8; d[o + 1] = sable ? b[i + 1] * w : 10; d[o + 2] = sable ? b[i + 2] * w : 18; d[o + 3] = 255;
      }
      petitB.getContext('2d').putImageData(imgB, 0, 0);
      dernierS = { poses: im.poses.slice(), hp: im.hp.slice(), ap: im.ap.slice(), g: im.g.slice(0, im.ng * 12), ng: im.ng };
    }
    function dessinerSuspendu() {
      const w = hote.clientWidth || innerWidth, hh = hote.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (toile.width !== Math.round(w * dpr) || toile.height !== Math.round(hh * dpr)) { toile.width = Math.round(w * dpr); toile.height = Math.round(hh * dpr); }
      const X0 = -2.7, X1 = 2.7, Y0 = -3.0, Y1 = 8.6, s = Math.min(toile.width / (X1 - X0), toile.height / (Y1 - Y0));
      cadreS = { ox: toile.width / 2, oy: toile.height / 2 + ((Y0 + Y1) / 2) * s, s, dpr };
      const X = (x) => cadreS.ox + x * s, Y = (y) => cadreS.oy - y * s;
      const fond = ctx.createLinearGradient(0, 0, 0, toile.height); fond.addColorStop(0, '#0b1022'); fond.addColorStop(0.8, '#1a2133'); fond.addColorStop(1, '#3a3f52');
      ctx.fillStyle = fond; ctx.fillRect(0, 0, toile.width, toile.height);
      if (!dernierS) return;
      const { PLATEAUX, NXp, NZp, NC, BASSIN, MAT } = SU, P = dernierS.poses;
      ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.moveTo(X(MAT.x), Y(-3)); ctx.lineTo(X(MAT.x), Y(8.2)); ctx.stroke();
      ctx.drawImage(petitB, X(BASSIN.x0), Y(BASSIN.y0 + BASSIN.NY * BASSIN.c), (BASSIN.x1 - BASSIN.x0) * s, BASSIN.NY * BASSIN.c * s);
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2 * dpr; ctx.strokeRect(X(BASSIN.x0), Y(BASSIN.y1), (BASSIN.x1 - BASSIN.x0) * s, (BASSIN.y1 - BASSIN.y0) * s);
      for (let k = 0; k < PLATEAUX.length; k++) {
        const p = PLATEAUX[k], o = k * 16, px = P[o], py = P[o + 1], th = P[o + 3], c = Math.cos(th), sn = Math.sin(th);
        const M = (lx, ly) => [X(px + c * lx - sn * ly), Y(py + sn * lx + c * ly)];
        ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.bras)); ctx.lineTo(X(px), Y(py + p.anse)); ctx.stroke();
        // le profil du sable : la plus grande hauteur sur la profondeur, couleur moyenne
        ctx.beginPath(); let a = M(-p.W / 2, 0); ctx.moveTo(a[0], a[1]);
        let r = 0, g = 0, b = 0, n = 0;
        for (let x = 1; x < NXp - 1; x++) {
          let hm = 0; for (let z = 1; z < NZp - 1; z++) { const i = k * NC + z * NXp + x, hv = dernierS.hp[i]; if (hv > hm) hm = hv; if (dernierS.hp[i] > 0.005) { r += dernierS.ap[i * 4]; g += dernierS.ap[i * 4 + 1]; b += dernierS.ap[i * 4 + 2]; n++; } }
          a = M((x - (NXp - 1) / 2) * p.dx, hm); ctx.lineTo(a[0], a[1]);
        }
        a = M(p.W / 2, 0); ctx.lineTo(a[0], a[1]); ctx.closePath();
        ctx.fillStyle = n ? `rgb(${r / n | 0},${g / n | 0},${b / n | 0})` : '#c8b490'; ctx.fill();
        ctx.strokeStyle = '#a07a46'; ctx.lineWidth = 3 * dpr; ctx.beginPath(); a = M(-p.W / 2, 0); ctx.moveTo(a[0], a[1]); a = M(p.W / 2, 0); ctx.lineTo(a[0], a[1]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(...M(0, 0)); ctx.lineTo(...M(0, -p.dq)); ctx.stroke();
        ctx.fillStyle = '#c09050'; ctx.beginPath(); ctx.arc(...M(0, -p.dq), 5 * dpr, 0, 6.283); ctx.fill();
      }
      const G = dernierS.g;
      for (let q = 0; q < dernierS.ng; q++) {
        const o = q * 12, st = G[o + 10]; if (st !== 1 && st !== 6 && st !== 8) continue;
        const v = G[o + 8] | 0; ctx.fillStyle = st === 6 ? 'rgba(170,200,255,.6)' : `rgb(${v >> 16 & 255},${v >> 8 & 255},${v & 255})`;
        ctx.globalAlpha = st === 8 ? 0.5 * G[o + 7] : 0.85;
        ctx.fillRect(X(G[o]) - dpr, Y(G[o + 1]) - dpr, 2 * dpr, (st === 6 ? 5 : 2) * dpr);
      }
      ctx.globalAlpha = 1;
    }
    function viserSuspendu(cx, cy) {
      if (!cadreS || !dernierS) return null;
      const r = toile.getBoundingClientRect(), d = cadreS.dpr;
      const x = ((cx - r.left) * d - cadreS.ox) / cadreS.s, y = (cadreS.oy - (cy - r.top) * d) / cadreS.s;
      let pk = -1, pd = 0.6, lx = 0;
      for (let k = 0; k < SU.PLATEAUX.length; k++) {
        const o = k * 16, P = dernierS.poses, th = P[o + 3], c = Math.cos(th), sn = Math.sin(th), dx = x - P[o], dy = y - P[o + 1];
        const qx = c * dx + sn * dy, qy = -sn * dx + c * dy, dd = Math.hypot(Math.max(0, Math.abs(qx) - SU.PLATEAUX[k].W / 2), qy - 0.05);
        if (dd < pd) { pd = dd; pk = k; lx = qx; }
      }
      return { x, y, z: 0, plateau: pk, lx, lz: 0, ly: 0.05 };
    }
    function champ(im) {
      if (im.suspendu) { if (SU) champSuspendu(im); return; }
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
      if (im.suspendu) { if (SU) dessinerSuspendu(); return; }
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
    function viser(cx, cy, suspendu) {
      if (suspendu) return viserSuspendu(cx, cy);
      const r = toile.getBoundingClientRect(), d = cadre.dpr || 1;
      const px = ((cx - r.left) * d - cadre.x) / cadre.s, pz = ((cy - r.top) * d - cadre.y) / cadre.s;
      if (px < 4 || pz < 4 || px > NX - 4 || pz > NZ - 4) return null;
      return { x: px * DX - WX / 2, z: pz * DX - WZ / 2 };
    }
    return { champ, dessiner, viser, toile };
  }
  window.SABLE_REPLI = { creer };
})();

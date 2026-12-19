/* Microcosmes — mc-essai.js : cinq scènes d'essai fabriquées en code (cellules, amidon, sel, sable, coupe). Elles servent de repli si les échantillons
   du module (MCSCENES) manquent, et de banc d'essai pour les appareils. Même forme de `scene` que MCSCENES (voir DEMANDES du chantier).
   Global MC_ESSAI : liste(), creer(id, appareilId) → Promise<scene>. */
(function () {
  'use strict';
  const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cv = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  function voronoi(n, k, r, rgbCell, rgbWall, relief) {
    const pts = []; for (let i = 0; i < k; i++) pts.push([r() * n, r() * n]);
    // les points sont répétés en miroir pour que la lame se raccorde (répétition miroir)
    const A = cv(n), H = cv(n), a = A.getContext('2d'), h = H.getContext('2d'), ia = a.createImageData(n, n), ih = h.createImageData(n, n);
    const g = []; for (let i = 0; i < k; i++) g.push([r() * .3 + .85, r() * .25 + .8, r() * .2 + .85]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let d1 = 1e9, d2 = 1e9, j = 0;
      for (let i = 0; i < k; i++) { const dx = pts[i][0] - x, dy = pts[i][1] - y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; j = i; } else if (d < d2) d2 = d; }
      const w = Math.sqrt(d2) - Math.sqrt(d1), m = Math.max(0, 1 - w / 7), o = (y * n + x) * 4, c = g[j];
      const nuc = Math.exp(-d1 / 700) * .6;
      for (let q = 0; q < 3; q++) { ia.data[o + q] = (rgbCell[q] * c[q] * (1 - m) + rgbWall[q] * m) * (1 - nuc * (q === 0 ? .55 : .35)); }
      ia.data[o + 3] = 255;
      const hv = Math.min(255, 70 + m * 185 + nuc * 90); ih.data[o] = ih.data[o + 1] = ih.data[o + 2] = hv; ih.data[o + 3] = 255;
    }
    a.putImageData(ia, 0, 0); h.putImageData(ih, 0, 0); return [A, H];
  }
  function amidon(n, r) {
    const A = cv(n), H = cv(n), a = A.getContext('2d'), h = H.getContext('2d');
    a.fillStyle = '#efece6'; a.fillRect(0, 0, n, n); h.fillStyle = '#404040'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < 46; i++) {
      const x = r() * n, y = r() * n, R = 26 + r() * 62, e = .62 + r() * .3, ang = r() * 3.14, hx = (r() - .5) * .35;
      for (const [ctx, ton] of [[a, 0], [h, 1]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1, e);
        const gr = ctx.createRadialGradient(R * hx, 0, 0, 0, 0, R);
        if (!ton) { gr.addColorStop(0, '#d6d1cb'); gr.addColorStop(.7, '#e4dfd8'); gr.addColorStop(1, '#8e8a85'); } else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#707070'); }
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
        if (!ton) { ctx.strokeStyle = '#7b756e55'; ctx.lineWidth = 1; for (let k = 1; k < 9; k++) { ctx.beginPath(); ctx.arc(R * hx * (1 - k / 9), 0, R * k / 9.5, 0, 6.2832); ctx.stroke(); } }
        ctx.restore();
      }
    }
    return [A, H];
  }
  function grains(n, r, sel) {
    const A = cv(n), H = cv(n), a = A.getContext('2d'), h = H.getContext('2d');
    a.fillStyle = sel ? '#6f7377' : '#8a7c68'; a.fillRect(0, 0, n, n); h.fillStyle = '#101010'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < (sel ? 70 : 160); i++) {
      const x = r() * n, y = r() * n, R = (sel ? 40 : 20) + r() * (sel ? 56 : 40), ang = r() * 6.28, hh = 90 + r() * 150, k = sel ? 4 : 5 + (r() * 4 | 0);
      const c = sel ? 225 + r() * 28 : 0; const col = sel ? 'rgb(' + c + ',' + c + ',' + (c + 4) + ')' : 'hsl(' + (28 + r() * 22) + ',' + (30 + r() * 30) + '%,' + (38 + r() * 34) + '%)';
      for (const [ctx, ton] of [[a, 0], [h, 1]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.beginPath(); for (let j = 0; j < k; j++) { const t = j / k * 6.2832, rr = R * (sel ? 1 : .75 + .25 * r()); ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); } ctx.closePath();
        ctx.fillStyle = ton ? 'rgb(' + hh + ',' + hh + ',' + hh + ')' : col; ctx.fill();
        if (ton) { ctx.strokeStyle = 'rgb(' + (hh * .6 | 0) + ',' + (hh * .6 | 0) + ',' + (hh * .6 | 0) + ')'; ctx.lineWidth = 6; ctx.stroke(); } else { ctx.strokeStyle = '#0006'; ctx.lineWidth = 3; ctx.stroke(); }
        ctx.restore();
      }
    }
    return [A, H];
  }
  function coupe(n, r) {
    const A = cv(n), a = A.getContext('2d');
    a.fillStyle = '#c9c9c9'; a.fillRect(0, 0, n, n);
    a.strokeStyle = '#303030'; a.lineWidth = 12; a.beginPath(); a.ellipse(n / 2, n / 2, n * .38, n * .3, .3, 0, 6.2832); a.stroke();
    a.fillStyle = '#6a6a6a'; a.beginPath(); a.ellipse(n * .5, n * .5, n * .16, n * .12, .3, 0, 6.2832); a.fill();
    for (let i = 0; i < 60; i++) { const x = n * (.2 + r() * .6), y = n * (.25 + r() * .5), R = 8 + r() * 20, g = 40 + r() * 70; a.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; a.beginPath(); a.ellipse(x, y, R, R * .5, r() * 3, 0, 6.2832); a.fill(); a.strokeStyle = '#2a2a2a'; a.lineWidth = 3; a.stroke(); for (let k = 0; k < 5; k++) { a.beginPath(); a.moveTo(x - R * .6, y + (k - 2) * R * .18); a.lineTo(x + R * .6, y + (k - 2) * R * .18); a.stroke(); } }
    return [A, null];
  }
  const CAT = {
    oignon: { nom: 'Oignon (essai)', app: ['droit', 'inverse'], couleur: '#d98aa6', make: () => { const [A, H] = voronoi(1024, 60, rng(11), [244, 192, 208], [150, 70, 100], 1); return { niveaux: [{ albedo: A, hauteur: H, w_um: 700 }], relief_um: 24, z0_um: 0, repete: true, hdir: -1, info: { notice: 'Des cellules d\u2019oignon rouge : les parois, un noyau dans chacune. Scène d\u2019essai fabriquée en code.', bire: .12 } }; } },
    amidon: { nom: 'Amidon (essai)', app: ['droit', 'inverse'], couleur: '#d6d1c9', make: () => { const [A, H] = amidon(1024, rng(5)); return { niveaux: [{ albedo: A, hauteur: H, w_um: 420 }], relief_um: 18, z0_um: 0, repete: true, hdir: -1, info: { notice: 'Grains d\u2019amidon de pomme de terre. Entre deux filtres croisés, chaque grain porte une croix noire.', bire: 1 } }; } },
    sel: { nom: 'Sel (essai)', app: ['stereo', 'meb'], couleur: '#c0c4c8', make: () => { const [A, H] = grains(1024, rng(3), true); return { niveaux: [{ albedo: A, hauteur: H, w_um: 4000 }], relief_um: 1200, z0_um: 0, repete: true, hdir: 1, info: { notice: 'Des cristaux de sel. Scène d\u2019essai.', bire: 0 } }; } },
    sable: { nom: 'Sable (essai)', app: ['stereo', 'meb'], couleur: '#b59c76', make: () => { const [A, H] = grains(1024, rng(8), false); return { niveaux: [{ albedo: A, hauteur: H, w_um: 6000 }], relief_um: 1500, z0_um: 0, repete: true, hdir: 1, info: { notice: 'Grains de sable de plage : anguleux. Scène d\u2019essai.', bire: 0 } }; } },
    coupe: { nom: 'Coupe (essai)', app: ['met'], couleur: '#777', make: () => { const [A] = coupe(1024, rng(2)); return { niveaux: [{ albedo: A, hauteur: null, w_um: 9 }], relief_um: .07, z0_um: 0, repete: false, hdir: -1, info: { notice: 'Une cellule coupée en tranches de 70 nm. Scène d\u2019essai.', bire: 0 } }; } },
  };
  const cache = {};
  window.MC_ESSAI = {
    liste: () => Object.keys(CAT).map((id) => ({ id, nom: CAT[id].nom, appareils: CAT[id].app, groupe: 'Essais', couleur: CAT[id].couleur, vignette: null })),
    creer(id, app) {
      const c = CAT[id]; if (!c) return Promise.reject(new Error('scène inconnue'));
      const s = cache[id] || (cache[id] = c.make());
      return Promise.resolve(Object.assign({ id, nom: c.nom, vivants: null }, s, { appareil: app }));
    },
  };
})();

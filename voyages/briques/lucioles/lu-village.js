/* Les lucioles — le hameau : trois fenêtres et trois lampadaires qu'on éteint un par un. Tant qu'ils brillent, le bas du ciel
   est orangé, les étoiles s'effacent et la moitié du pré n'ose pas. À la dernière, la Voie lactée monte et la prairie se rallume. */
'use strict';
(function () {
  const L = [[978, 461, 0], [1046, 468, 0], [1083, 457, 0], [953, 476, 1], [1013, 473, 1], [1113, 468, 1]].map(([x, y, lampe]) => ({ x, y, lampe, on: true, i: 1, delai: -1 }));
  const uni = new Float32Array(32);
  let ville = 1;
  LU.village = {
    L, uni,
    get ville() { return ville; },
    toucher(x, y, rayon) {
      let m = null, d = rayon;
      for (const l of L) { const e = Math.hypot(x - l.x, y - l.y); if (e < d) { d = e; m = l; } }
      if (!m || m.delai >= 0) return !!m;
      m.delai = 0.45; return true;
    },
    pas(dt) {
      let n = 0;
      for (const l of L) {
        if (l.delai >= 0) { l.delai -= dt; if (l.delai < 0) l.on = !l.on; }
        l.i += ((l.on ? 1 : 0) - l.i) * Math.min(1, dt * (l.on ? 3 : 7)); if (l.i < 0.01) l.i = 0;
        if (l.on) n++;
      }
      /* la nuit revient lentement : une dizaine de secondes après la dernière lumière */
      const cible = n ? 0.45 + 0.55 * n / L.length : 0;
      ville += LU.borne(cible - ville, -dt * (n ? 0.12 : 0.075), dt * 0.3);
      for (let k = 0; k < L.length; k++) { const l = L[k]; uni[k * 4] = l.x; uni[k * 4 + 1] = l.y; uni[k * 4 + 2] = l.i; uni[k * 4 + 3] = l.lampe; }
    },
    points(lot) {
      for (const l of L) { if (l.i <= 0.01) continue; const d = lot.data, o = lot.n * 8; d[o] = l.x; d[o + 1] = l.y; d[o + 2] = l.lampe ? 1.7 : 1.15; d[o + 3] = l.i * (l.lampe ? 0.9 : 0.75); d[o + 4] = 8; d[o + 5] = 1; d[o + 6] = 0; d[o + 7] = 0; lot.n++; }
    }
  };
})();

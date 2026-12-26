/* Les lucioles — la vallée et sa haie : deux prés qui ne battent pas à la même heure ; on écarte les branches, et la trouée
   visible décide qui voit qui. */
'use strict';
(function () {
  const E_ = () => LU.essaim;
  const NH = 820, NG = 960, NB = 1100;
  LU.lieux.vallee = {
    titre: 'La vallée et sa haie',
    creer(N, images, graine) {
      const gl = N.gl, H = LU.essaim.HAIE, r = LU.graine(77);
      const E = LU.essaim.creer(graine || 11, NB), lum = new Float32Array(NB);
      const fond = { a: LU.texture(gl, images.vallee), d: LU.texture(gl, images.prof), ciel: LU.texture(gl, images.ciel) };
      const tHaie = LU.texture(gl, images.haie), tHerbes = LU.texture(gl, images.herbes);
      /* la haie : des rameaux en trois épaisseurs, du plus loin au plus près */
      const haie = LU.lot(gl, NH + 10, 3), S = [];
      for (let i = 0; i < NH; i++) {
        const z = H.z0 * Math.pow(H.z1 / H.z0, Math.pow(r(), 1.0)), bout = LU.lisse(H.z0, H.z0 + 0.9, z), larg = 0.5 + 0.3 * bout, lat = r() - 0.5;
        const haut = (1.06 + 0.55 * LU.lisse(2.8, 6.5, z) + 0.24 * Math.sin(z * 3.1) + 0.12 * Math.sin(z * 7.7)) * (0.55 + 0.45 * bout) + (i % 29 === 0 ? 0.28 : 0), k = Math.pow(r(), 0.85), L = (0.36 + 0.28 * r() * r() + (k > 0.8 ? 0.12 : 0)) * 585 / z;
        const u = 768 + 900 * (LU.essaim.xHaie(z) + lat * larg * (1.25 - 0.5 * k)) / z, v = LU.essaim.ySol(u, z) - k * haut * 585 / z + (k < 0.12 ? 14 / z : 0);
        S.push({ z, u, v, h: L, w: L * 0.66, a: lat * 1.5 + (r() - 0.5) * 0.9, c: r() * 5 | 0, l: r() < 0.5 ? 0 : 1, m: r() < 0.5 ? 1 : 0, t: LU.borne(0.05 + 1.0 * k * k + 0.8 * r() * r() + lat * 0.25, 0.15, 1.6), dx: 0, dy: 0, da: 0 });
      }
      S.sort((a, b) => b.z - a.z);
      for (const s of S) s.cede = r() < 0.09 ? 0.15 + 0.3 * r() : 0.85 + 0.4 * r();
      /* au premier plan, des pousses de noisetier : leurs nervures apparaissent quand l'une passe */
      [[320, 1075, 0.3], [545, 1100, -0.2], [1225, 1080, -0.35], [1010, 1120, 0.25], [215, 1090, -0.4], [1340, 1095, 0.3]].forEach(([u, v, a], i) => S.push({ z: 1.04, u, v, h: 250 + 60 * r(), w: (250 + 60 * r()) * 0.66, a, c: [1, 4, 1, 4, 2, 1][i], l: i === 4 ? 1 : 0, m: i & 1, t: 0.85, dx: 0, dy: 0, da: 0, cede: 0 }));
      /* les herbes : une frange proche qui encadre, et des touffes dans les deux prés */
      const herbes = LU.lot(gl, NG, 3), G = [];
      const plante = (u, v, z, hm, c, l, t) => { const h = hm * 585 / z; G.push({ z, u, v, h, w: h * (l === 0 ? 0.80 : 0.94), a: (r() - 0.5) * 0.45, c, l, m: r() < 0.5 ? 1 : 0, t }); };
      const choisir = () => { const q = r(); return q < 0.74 ? [r() * 5 | 0, 0] : q < 0.80 ? [4, 2] : q < 0.86 ? [0, 1] : q < 0.89 ? [1, 1] : q < 0.905 ? [2, 1] : q < 0.92 ? [3 + (r() * 2 | 0), 1] : [r() * 4 | 0, 2]; };
      for (let i = 0; i < 180; i++) { const u = r() * 1600 - 30, bord = Math.abs(u - 768) / 768, [c, l] = choisir(), z = 1.02 + r() * 0.3;
        plante(u, 1010 + r() * 80, z, (0.16 + r() * 0.24) * (0.75 + 0.9 * bord * bord), c, l, 0.45 + r() * 0.55); }
      for (let i = 0; i < 500; i++) { const z = 1.3 * Math.pow(5.5 / 1.3, r()), u = r() * 1536, [c, l] = choisir(); plante(u, LU.essaim.ySol(u, z) + 6, z, 0.10 + r() * 0.17, c, l, 0.35 + r() * 0.5); }
      for (let i = 0; i < 30; i++) { const z = H.z0 * (0.86 + r() * 0.5), u = LU.essaim.uHaie(z) + (r() - 0.5) * 260 / z * 2, [c, l] = choisir(); plante(u, LU.essaim.ySol(u, z) + 10, z, 0.26 + r() * 0.3, c, l, 0.5 + r() * 0.4); }
      /* le premier plan : grandes herbes et feuilles qui encadrent, plus hautes dans les coins */
      for (let i = 0; i < 34; i++) { const g = i % 2 ? 1 : -1, b = Math.pow(r(), 1.6), u = 768 + g * (790 - b * 520), h = (400 - 250 * b) * (0.65 + 0.5 * r()), q = r();
        const c = q < 0.45 ? [4, 2] : q < 0.62 ? [r() * 5 | 0, 0] : q < 0.74 ? [0, 1] : q < 0.86 ? [0, 2] : [2, 2];
        G.push({ z: 0.96 + r() * 0.06, u, v: 1040 + r() * 50, h, w: h * 0.94, a: -g * 0.12 + (r() - 0.5) * 0.5, c: c[0], l: c[1], m: r() < 0.5 ? 1 : 0, t: 0.3 + 0.5 * r() }); }
      G.sort((a, b) => b.z - a.z);
      const V = [[2, 330], [345, 653], [672, 1004]];
      G.forEach((p, i) => { const d = herbes.data, o = i * 12; d[o] = p.u; d[o + 1] = p.v; d[o + 2] = p.w; d[o + 3] = p.h; const rogne = p.l === 0 ? 0.012 : 0; d[o + 4] = p.c * 0.2 + 0.002 + rogne; d[o + 5] = V[p.l][0] / 1024; d[o + 6] = 0.196 - 2 * rogne; d[o + 7] = (V[p.l][1] - V[p.l][0]) / 1024; d[o + 8] = p.a; d[o + 9] = p.z; d[o + 10] = p.t * (p.l === 1 && p.c > 0 && p.c < 3 ? 0.55 : 1); d[o + 11] = p.m; });
      herbes.n = G.length;
      const doigts = new Map(), trous = E.trous, scene = { vue: new Float32Array(4), fond, lampes: LU.village.uni, plantes: [{ lot: haie, tex: tHaie }, { lot: herbes, tex: tHerbes }] };
      const fermer = () => { for (const h of trous) { h.ferme = true; h.tenu = false; } };

      return {
        E, scene, trous, fermer,
        get ouverte() { return trous.some((h) => !h.ferme && h.s > 0.25); },
        pas(dt, t) {
          for (let i = trous.length - 1; i >= 0; i--) { const h = trous[i];
            h.s += ((h.ferme ? 0 : 1) - h.s) * Math.min(1, dt * (h.ferme ? 3.2 : 4));
            if (!h.ferme) h.r += ((h.tenu ? 175 : Math.max(h.r, 115)) - h.r) * Math.min(1, dt * (h.tenu ? 1.6 : 3));
            if (h.ferme && h.s < 0.02) trous.splice(i, 1); }
          E.P = LU.village.ville;
          LU.essaim.pas(E, dt, t);
          for (let i = 0; i < NB; i++) lum[i] = Math.max(E.I[i], lum[i] * 0.955);
          for (const s of S) {
            let tx = 0, ty = 0, ta = 0;
            if (trous.length) {
              const cx = s.u + Math.sin(s.a) * s.h * 0.5, cy = s.v - Math.cos(s.a) * s.h * 0.5;
              for (const h of trous) { const dx = cx - h.x, dy = cy - h.y, d = Math.hypot(dx, dy) + 0.01, lim = h.r * LU.essaim.forme(h, Math.atan2(dy, dx)) + s.h * 0.30; if (d >= lim) continue;
                const p = (lim - d) * h.s * s.cede, haut = dy < 0 ? -dy / d : 0;
                tx += (dx / d) * p * (1 + 0.5 * haut); ty += dy > 0 ? (dy / d) * p * 0.8 : p * 0.22 * haut; ta += (dx < 0 ? -1 : 1) * h.s * s.cede * (0.55 + 0.9 * haut) * (1 - d / lim); }
            }
            const k = Math.min(1, dt * 7); s.dx += (tx - s.dx) * k; s.dy += (ty - s.dy) * k; s.da += (ta - s.da) * k;
          }
        },
        /* remplit les lots : rameaux, taches de lumière, points */
        preparer(vueZoom) {
          const d = haie.data;
          for (let i = 0; i < S.length; i++) { const s = S[i], o = i * 12; d[o] = s.u + s.dx; d[o + 1] = s.v + s.dy; d[o + 2] = s.w; d[o + 3] = s.h; d[o + 4] = s.c * 0.2 + 0.002; d[o + 5] = s.l * 0.5 + 0.004; d[o + 6] = 0.196; d[o + 7] = 0.488; d[o + 8] = s.a + s.da; d[o + 9] = s.z; d[o + 10] = s.t; d[o + 11] = s.m; }
          haie.n = S.length;
          const a = N.taches.data, p = N.points.data; let na = 0, np = 0;
          for (let i = 0; i < NB; i++) {
            const l = lum[i]; if (l < 0.015) continue;
            /* basse : petite flaque vive ; haute : large et pâle ; plus loin, plus petite */
            const z = E.z[i], alt = E.alt[i], R = (95 + 330 * alt) * (0.8 + 0.4 * ((E.ph[i] * 7) % 1)) / Math.pow(z, 0.9), o = na * 8;
            a[o] = E.x[i]; a[o + 1] = E.y[i] + Math.min(R * 0.5, alt * 300 / z); a[o + 2] = R; a[o + 3] = l * (1.7 / (1 + alt * alt * 14)) * (1 - 0.75 * LU.lisse(3.5, 8.8, z)) * (1.2 - 0.25 * E.P); a[o + 4] = z; a[o + 5] = (E.ph[i] * 13) % 6.28; na++;
            const q = np * 8, I = E.I[i];
            if (I > 0.02) { p[q] = E.x[i]; p[q + 1] = E.y[i]; p[q + 2] = Math.max(1.45, 3.9 / Math.pow(z, 0.6)) * (0.75 + 0.25 * I); p[q + 3] = Math.min(1, I * 1.5); p[q + 4] = z; p[q + 5] = 0; np++; }
          }
          N.taches.n = na; N.points.n = np; LU.village.points(N.points);
        },
        doigt(type, x, y, id, t) {
          let d = doigts.get(id);
          if (type === 'bas') {
            if (LU.village.toucher(x, y, 34)) return;
            const dansHaie = x > 610 && x < 990 && y > 290 && y < 850;
            let h = null;
            if (dansHaie) { h = trous.find((q) => !q.ferme && Math.hypot(q.x - x, q.y - y) < q.r * 0.9);
              if (!h) { h = { x, y, r: 45, s: 0, tenu: true, ferme: false, g: r() * 6.28 }; trous.push(h); if (trous.length > 6) trous.shift(); }
              h.tenu = true; }
            d = { x, y, h, piste: [[x, t]] }; doigts.set(id, d);
          }
          if (!d) return;
          if (type === 'bouge') {
            d.piste.push([x, t]); while (d.piste.length > 1 && t - d.piste[0][1] > 0.3) d.piste.shift();
            if (Math.abs(x - d.piste[0][0]) > 330 && trous.length) { fermer(); d.h = null; d.balaye = true; }
            if (d.h && !d.balaye) { const h = d.h; h.x += (x - d.x); h.y += (y - d.y); }
            d.x = x; d.y = y;
          }
          /* hors de la haie, les plus proches s'écartent en douceur (jamais elles ne viennent) */
          if (!d.h && type !== 'haut' && !d.balaye) for (let i = 0; i < NB; i++) { const dx = E.x[i] - x, dy = E.y[i] - y, q = Math.hypot(dx, dy); if (q < 110 && q > 0.1) { const f = (110 - q) * (type === 'bas' ? 0.18 : 0.08); E.ox[i] += dx / q * f; E.oy[i] += dy / q * f; } }
          if (type === 'haut') { if (d.h) d.h.tenu = false; doigts.delete(id); }
        }
      };
    }
  };
})();

/* Les lucioles — la vallée et sa haie : deux prés qui ne battent pas à la même heure ; on écarte les branches, et la trouée
   visible décide qui voit qui. */
'use strict';
(function () {
  const E_ = () => LU.essaim;
  const NH = 560, NG = 420, NB = 1100;
  /* les posées : la lanterne (x, y repère image, bas de l'écran à 997), le rayon qu'elle éclaire */
  const POSEES = [[108, 856, 74], [1486, 868, 74], [1385, 742, 72], [281, 840, 72], [668, 850, 72]];
  /* chacune son rythme de salves : éteinte le plus souvent, et jamais plus de deux à la fois */
  const salves = POSEES.map((q, i) => ({ debut: 1 + i * 2.6, n: 4 + (i * 3) % 3, periode: [9.7, 12.3, 11.1, 14.2, 13.0][i] }));
  /* la partie opaque de chaque case des planches (haie, herbes) : [demi-largeur, hauteur], en fraction de la case ; relevé une fois sur les images */
  const R_HAIE = [[0.9403,0.9911],[0.9403,0.9723],[0.9563,0.9911],[1,0.9864],[1,0.9958],[1,0.986],[1,0.9812],[1,0.9812],[1,0.986],[0.9881,0.9956]];
  const R_HERBES = [[0.86,0.988],[0.796,1],[0.876,0.9734],[0.732,0.9807],[0.796,1],[1,0.9789],[0.812,0.9867],[0.604,0.9944],[0.812,0.9944],[0.86,0.9944],[0.812,0.9883],[0.876,0.9955],[0.828,0.981],[0.988,1],[0.876,0.952]];
  LU.lieux.vallee = {
    titre: 'La vallée et sa haie', NB,
    /* T : les textures déjà envoyées ; essaim : déjà réuni ; un générateur, mené par tranches */
    * creer(N, T, essaim) {
      const gl = N.gl, H = LU.essaim.HAIE, r = LU.graine(77);
      const E = essaim, lum = new Float32Array(NB);
      const tHaie = T.haie, tHerbes = T.herbes;
      /* la haie : des rameaux en trois épaisseurs, du plus loin au plus près ; et l'ordre inverse, pour les cœurs opaques */
      const haie = LU.lot(gl, NH, 3), haieAv = LU.lot(gl, NH, 3), pousses = LU.lot(gl, 8, 3), S = [], rH = R_HAIE, rG = R_HERBES;
      for (const l of [haie, haieAv, pousses]) l.fige = true;
      const V = [[2, 330], [345, 653], [672, 1004]], px = (v) => Math.round(v * 853 / 1024);
      for (let i = 0; i < NH; i++) {
        const z = H.z0 * Math.pow(H.z1 / H.z0, Math.pow(r(), 1.0)), bout = LU.lisse(H.z0, H.z0 + 0.9, z), larg = 0.5 + 0.3 * bout, lat = r() - 0.5;
        const haut = (1.06 + 0.55 * LU.lisse(2.8, 6.5, z) + 0.24 * Math.sin(z * 3.1) + 0.12 * Math.sin(z * 7.7)) * (0.55 + 0.45 * bout) + (i % 29 === 0 ? 0.28 : 0), k = Math.pow(r(), 0.85), L = (0.40 + 0.31 * r() * r() + (k > 0.8 ? 0.13 : 0)) * 585 / z;
        const u = 768 + 900 * (LU.essaim.xHaie(z) + lat * larg * (1.25 - 0.5 * k)) / z, v = LU.essaim.ySol(u, z) - k * haut * 585 / z + (k < 0.12 ? 14 / z : 0);
        S.push({ z, u, v, h: L, w: L * 0.66, a: lat * 1.5 + (r() - 0.5) * 0.9, c: r() * 5 | 0, l: r() < 0.5 ? 0 : 1, m: r() < 0.5 ? 1 : 0, t: LU.borne(0.05 + 1.0 * k * k + 0.8 * r() * r() + lat * 0.25, 0.15, 1.6), dx: 0, dy: 0, da: 0 });
      }
      S.sort((a, b) => b.z - a.z);
      for (const s of S) s.cede = r() < 0.09 ? 0.15 + 0.3 * r() : 0.85 + 0.4 * r();
      /* au premier plan, des pousses de noisetier : leurs nervures apparaissent quand l'une passe */
      [[320, 1075, 0.3], [545, 1100, -0.2], [1225, 1080, -0.35], [1010, 1120, 0.25], [215, 1090, -0.4], [1340, 1095, 0.3]].forEach(([u, v, a], i) => S.push({ z: 1.04, u, v, h: 250 + 60 * r(), w: (250 + 60 * r()) * 0.66, a, c: [1, 4, 1, 4, 2, 1][i], l: i === 4 ? 1 : 0, m: i & 1, t: 0.85, dx: 0, dy: 0, da: 0, cede: 0 }));
      /* les herbes : une frange proche qui encadre, et des touffes dans les deux prés */
      const herbes = LU.lot(gl, NG, 3), herbesAv = LU.lot(gl, NG, 3), touffes = LU.lot(gl, 700, 3), G = []; herbes.fige = herbesAv.fige = true;
      const plante = (u, v, z, hm, c, l, t) => { const h = hm * 585 / z; G.push({ z, u, v, h, w: h * (l === 0 ? 0.80 : 0.94), a: (r() - 0.5) * 0.45, c, l, m: r() < 0.5 ? 1 : 0, t }); };
      const choisir = () => { const q = r(); return q < 0.74 ? [r() * 5 | 0, 0] : q < 0.80 ? [4, 2] : q < 0.86 ? [0, 1] : q < 0.89 ? [1, 1] : q < 0.905 ? [2, 1] : q < 0.92 ? [3 + (r() * 2 | 0), 1] : [r() * 4 | 0, 2]; };
      for (let i = 0; i < 70; i++) { const u = r() * 1600 - 30, bord = Math.abs(u - 768) / 768, [c, l] = choisir(), z = 1.02 + r() * 0.3;
        plante(u, 1010 + r() * 80, z, (0.16 + r() * 0.24) * (0.75 + 0.9 * bord * bord), c, l, 0.45 + r() * 0.55); }
      for (let i = 0; i < 620; i++) { const z = 1.3 * Math.pow(5.5 / 1.3, r()), u = r() * 1536, [c, l] = choisir(); plante(u, LU.essaim.ySol(u, z) + 6, z, 0.10 + r() * 0.17, c, l, 0.35 + r() * 0.5); }
      for (let i = 0; i < 30; i++) { const z = H.z0 * (0.86 + r() * 0.5), u = LU.essaim.uHaie(z) + (r() - 0.5) * 260 / z * 2, [c, l] = choisir(); plante(u, LU.essaim.ySol(u, z) + 10, z, 0.26 + r() * 0.3, c, l, 0.5 + r() * 0.4); }
      G.sort((a, b) => b.z - a.z);
      /* au-delà de 1,6 m, les touffes sont cuites une fois pour toutes dans la matière du pré : elles ne coûtent plus rien */
      const ecrire = (L, p) => { const k = p.l * 5 + p.c, [kw, kh] = rG[k], sx = p.c * 256 + 3, sy = px(V[p.l][0]), sw = 250, sh = px(V[p.l][1]) - sy;
        L.data.set([p.u, p.v, p.w * kw, p.h * kh, (sx + sw * (1 - kw) / 2) / 1280, (sy + sh * (1 - kh)) / 853, sw * kw / 1280, sh * kh / 853, p.a, p.z, p.t * (p.l === 1 && p.c > 0 && p.c < 3 ? 0.55 : 1), p.m + 2 * (10 + k)], L.n++ * 12); };
      const pres = G.filter((p) => p.z <= 1.6).slice(0, NG);
      for (const p of G) if (p.z > 1.6) ecrire(touffes, p); for (const p of pres) ecrire(herbes, p); for (const p of pres.reverse()) ecrire(herbesAv, p);
      yield;
      const cuit = N.cuirePays(T.vallee, T.prof, tHerbes, touffes), fond = { a: cuit.a, n: cuit.n, ciel: T.ciel }; yield;
      const bHaie = N.cuireBords(tHaie, 1280, 853), bHerbes = N.cuireBords(tHerbes, 1280, 853); yield;
      /* le tout premier plan, et le cadre en haut à gauche */
      const devant = { lot: LU.lot(gl, 48, 3), tex: T.proche, relief: N.cuireProche(T.proche), f: new Float32Array(24) }; devant.lot.fige = true;
      const Q = { feuille: [0, 0, 768, 512], rosee: [768, 0, 461, 498], ortie: [0, 512, 461, 498], rameau: [470, 512, 307, 512], rameau2: [780, 512, 307, 512], tronc: [1270, 0, 260, 880] };
      const mettre = (q, x, y, w, ang, miroir, genre, ancre) => { const [a, b, c, d] = Q[q], L = devant.lot, o = L.n++ * 12; L.data.set([x, y, w, w * d / c, a / 1536, b / 1024, c / 1536, d / 1024, ang, miroir, genre, ancre || 0], o); };
      mettre('tronc', 62, 500, 235, 0.03, 0, 1, 1); devant.lot.data[3] = 1100;
      for (let i = 0; i < 30; i++) { const q = r(), x = 25 + r() * 480, y = 25 + r() * r() * 190 * (1 - x / 640);
        mettre(i & 1 ? 'rameau' : 'rameau2', x, y, 52 + 36 * q, 1.4 + r() * 1.9, i % 3 ? 0 : 1, 1, 1); }
      const tige = (x0, y0, x1, y1) => { const L = devant.lot, o = L.n++ * 12, dx = x0 - x1; L.data.set([(x0 + x1) / 2, (y0 + y1) / 2, Math.max(24, Math.abs(dx) * 2), y0 - y1, 0, 0, 1, 1, 0, dx < 0 ? 1 : 0, 3, 0], o); };
      tige(170, 1012, 134, 884); tige(1428, 1012, 1462, 888); tige(297, 1012, 281, 900);
      mettre('feuille', 82, 884, 196, 0.34, 1, -1); mettre('feuille', 1512, 896, 184, -0.38, 0, -1);
      mettre('ortie', 285, 908, 170, 0.1, 0, 0);
      mettre('rosee', 648, 920, 225, -0.08, 0, 0); mettre('rosee', 1432, 845, 310, 0.06, 1, 0);
      mettre('rosee', 96, 962, 165, 0.22, 0, 0); mettre('rosee', 1462, 975, 150, -0.3, 1, 0);
      /* les posées : de vrais insectes, qui palpent, se replacent, font trois pas et reviennent */
      const posees = POSEES.map(([x, y], i) => { const b = new LU.Luciole({ graine: 20 + i, k: 0.155 }), g = i === 1 || i === 2 ? -1 : 1; b.x = 0; b.y = -66 * b.k; b.dir = g; b.pi = 0.04; b.ax = x + 21 * g; b.ay = y - 3 + (i === 4 ? 6 : 0); b.pente = [-0.16, 0.14, 0.12, -0.10, -0.18][i]; b.att = 1 + i * 1.7; b.but = 0; return b; });
      const solP = (x, i) => (i > 2 ? -1.1 : 0.5), regP = { vue: null, lampe: new Float32Array(4), ambiante: new Float32Array([0.011, 0.020, 0.036]), lumiere: new Float32Array([0.86, 0.92, 0.17]), ciel: new Float32Array([0.005, 0.011, 0.024]), lueur: 0, t: 0, fondu: 1, gain: 1.6 };
      const viePosee = (b, i, dt, I) => { const on = LU.onde, t = b.t; b.att -= dt;
        if (b.att < 0) { if (b.but !== null) { b.but = null; b.att = 1.5 + b.r() * 6; b.palpe = b.r() < 0.5 ? 1 : 0; } else { b.but = (b.r() - 0.5) * 13; b.att = 0.4 + b.r() * 1.1; b.palpe = 0; } }
        const e = b.but === null ? 0 : b.but - b.x, v = Math.abs(e) > 0.4 ? Math.sign(e) * 8 : 0; b.vx += (v - b.vx) * Math.min(1, dt * 10); b.x += b.vx * dt;
        b.courbe += ((I > 0.4 ? -0.3 : 0.05) + 0.1 * on(t, 8 + i) - b.courbe) * Math.min(1, dt * 7); b.tete += (0.25 * on(t * 1.1, 10 + i) - b.tete) * Math.min(1, dt * 5); b.pi += (0.05 + 0.05 * on(t * 0.8, 30 + i) - b.pi) * Math.min(1, dt * 5); b.pas(dt, solP); };
      const betes = (t) => { const B = N.betes, v = scene.vue, dy = v[1] + v[3] - 997;
        for (let i = 0; i < posees.length; i++) { const b = posees[i], y = b.ay + dy; if (b.ax < v[0] - 40 || b.ax > v[0] + v[2] + 40 || y > v[1] + v[3] + 40) continue;
          B.vider(); B.repere(b.ax, y, b.pente, 1); b.dessiner(B, 1); const I = E.I[i], l = regP.lampe; l[0] = E.x[i]; l[1] = E.y[i]; l[2] = I; l[3] = 34; regP.vue = v; regP.lueur = I; regP.t = t; regP.fondu = N.fondu; B.dessiner(regP); } };
      const doigts = new Map(), trous = E.trous, scene = { vue: new Float32Array(4), fond, lampes: LU.village.uni, vallee: true, betes,
        coeurs: [{ lot: herbesAv, tex: tHerbes, bords: bHerbes }, { lot: pousses, tex: tHaie, bords: bHaie }, { lot: haieAv, tex: tHaie, bords: bHaie }], bords: [{ lot: haie, tex: tHaie, bords: bHaie }, { lot: pousses, tex: tHaie, bords: bHaie }, { lot: herbes, tex: tHerbes, bords: bHerbes }] };
      for (let i = 0; i < POSEES.length; i++) { E.z[i] = 1.0; E.cote[i] = POSEES[i][0] < 800 ? 0 : 1; }
      const fermer = () => { for (const h of trous) { h.ferme = true; h.tenu = false; } };

      scene.devant = devant;
      /* la haie n'est recalculée et renvoyée que lorsqu'elle bouge */
      const placer = (L, o, s) => { const d = L.data, rr = rH[s.l * 5 + s.c], kw = rr[0], kh = rr[1], h0 = s.l ? 416 : 424, y0 = (s.l ? 429 : 2) + h0 * (1 - kh); o *= 12; d[o] = s.u + s.dx; d[o + 1] = s.v + s.dy; d[o + 2] = s.w * kw; d[o + 3] = s.h * kh; d[o + 4] = (s.c * 256 + 125.5 - 125.5 * kw) / 1280; d[o + 5] = y0 / 853; d[o + 6] = 251 * kw / 1280; d[o + 7] = h0 * kh / 853; d[o + 8] = s.a + s.da; d[o + 9] = s.z; d[o + 10] = s.t; d[o + 11] = s.m + 2 * (s.l * 5 + s.c); };
      const poserHaie = () => { for (let i = 0; i < NH; i++) { placer(haie, i, S[i]); placer(haieAv, NH - 1 - i, S[i]); } haie.sale = haieAv.sale = true; };
      haie.n = haieAv.n = NH; poserHaie(); for (let i = NH; i < S.length; i++) placer(pousses, pousses.n++, S[i]);
      let remue = 0, bougee = false;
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
          /* les posées ne volent pas ; elles gardent une lueur lente entre deux salves */
          let allumees = 0; for (const q of salves) if (t >= q.debut && t < q.debut + q.n * 0.55 + 0.5) allumees++;
          for (let i = 0; i < POSEES.length; i++) { const q = salves[i];
            if (t > q.debut + q.n * 0.55 + 0.5) { q.debut += q.periode; while (q.debut < t) q.debut += q.periode; }
            if (t >= q.debut && t - q.debut < 1 / 60 && allumees > 2) { q.debut += 1.7; }
            const s = t - q.debut; let I = 0; if (s >= 0 && s < q.n * 0.55 + 0.5) { const k = Math.min(q.n - 1, s / 0.55 | 0), e = s - k * 0.55; I = e < 0.09 ? e / 0.09 : Math.exp(-(e - 0.09) / 0.19); }
            const b = posees[i]; viePosee(b, i, dt, I); const c = Math.cos(b.pente), sn = Math.sin(b.pente), lx = b.lx === undefined ? b.x : b.lx, ly = b.ly === undefined ? b.y : b.ly;
            E.I[i] = I; E.x[i] = b.ax + c * lx - sn * ly; E.y[i] = b.ay + sn * lx + c * ly + scene.vue[1] + scene.vue[3] - 997;
            devant.f[i * 4] = E.x[i]; devant.f[i * 4 + 1] = b.ay + sn * lx + c * ly - 4; devant.f[i * 4 + 2] = E.I[i]; devant.f[i * 4 + 3] = POSEES[i][2]; }
          for (let i = 0; i < NB; i++) lum[i] = Math.max(E.I[i], lum[i] * 0.955);
          if (trous.length) remue = 1.6; else if (remue > 0) remue -= dt;
          if (remue > 0) { bougee = true; for (const s of S) {
            let tx = 0, ty = 0, ta = 0;
            if (trous.length) {
              const cx = s.u + Math.sin(s.a) * s.h * 0.5, cy = s.v - Math.cos(s.a) * s.h * 0.5;
              for (const h of trous) { const dx = cx - h.x, dy = cy - h.y, d = Math.hypot(dx, dy) + 0.01, lim = h.r * LU.essaim.forme(h, Math.atan2(dy, dx)) + s.h * 0.30; if (d >= lim) continue;
                const p = (lim - d) * h.s * s.cede, haut = dy < 0 ? -dy / d : 0;
                tx += (dx / d) * p * (1 + 0.5 * haut); ty += dy > 0 ? (dy / d) * p * 0.8 : p * 0.22 * haut; ta += (dx < 0 ? -1 : 1) * h.s * s.cede * (0.55 + 0.9 * haut) * (1 - d / lim); }
            }
            const k = Math.min(1, dt * 7); s.dx += (tx - s.dx) * k; s.dy += (ty - s.dy) * k; s.da += (ta - s.da) * k;
          } }
        },
        /* remplit les lots : rameaux, taches de lumière, points */
        preparer(vueZoom) {
          if (bougee) { poserHaie(); bougee = false; }
          const a = N.taches.data, p = N.points.data; let na = 0, np = 0;
          for (let i = 0; i < NB; i++) {
            const l = lum[i]; if (l < 0.015) continue;
            /* basse : petite flaque vive ; haute : large et pâle ; plus loin, plus petite */
            const z = E.z[i], alt = E.alt[i], posee = i < POSEES.length, R = posee ? 60 : (75 + 270 * alt) * (0.8 + 0.4 * ((E.ph[i] * 7) % 1)) / Math.pow(z, 0.9), o = na * 8;
            a[o] = E.x[i]; a[o + 1] = E.y[i] + (posee ? 12 : Math.min(R * 0.3, Math.max(0.05, alt + E.dh[i]) * 220 / z)); a[o + 2] = R; a[o + 3] = l * ((E.ph[i] % 1) < 0.55 || posee ? 2.0 : 0.16) / (1 + alt * alt * 18) * (1 - 0.75 * LU.lisse(3.5, 8.8, z)) * (1.2 - 0.25 * E.P); a[o + 4] = z; a[o + 5] = (E.ph[i] * 13) % 6.28; na++;
            const q = np * 8, I = E.I[i];
            if (I > 0.02) { p[q] = E.x[i]; p[q + 1] = E.y[i]; p[q + 2] = posee ? 1.5 : Math.max(0.72, 2.8 / Math.pow(z, 0.62)) * (0.85 + 0.15 * I); p[q + 3] = Math.min(1, I * 1.8); p[q + 4] = posee ? 0.93 : z; p[q + 5] = 0; np++; }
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
          if (!d.h && type !== 'haut' && !d.balaye) for (let i = 0; i < NB; i++) { const dx = E.x[i] - x, dy = E.y[i] - y, q = Math.hypot(dx, dy); if (i >= POSEES.length && q < 110 && q > 0.1) LU.essaim.fuir(E, i, dx, dy, (110 - q) * (type === 'bas' ? 2.6 : 0.5)); }
          if (type === 'haut') { if (d.h) d.h.tenu = false; doigts.delete(id); }
        }
      };
    }
  };
})();

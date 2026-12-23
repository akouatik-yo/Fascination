/* Le Cristal · la vitre : le calcul du givre (aucun dessin ici).
   Réseau d'aiguilles dendritiques (principe : D. Tourret et A. Karma, « Multiscale dendritic needle network model »,
   Acta Materialia 61, 2013), écrit pour la vitre :
     - chaque grain de glace a une orientation (angle sur la vitre, inclinaison de son axe) d'où viennent les six directions
       de ses branches, vues en projection ;
     - une pointe avance d'autant plus vite que l'air devant elle est humide et froid, vide cette humidité, lance des branches
       filles, et s'arrête si une autre aiguille lui barre la route ou si l'humidité manque ;
     - l'humidité diffuse ; la chaleur du doigt diffuse aussi, fait fondre les fines barbes avant les grosses nervures ;
     - la glace coupée repart d'elle-même de ses bords là où il fait froid et humide : la repousse vient du geste.
   Le hasard dépend du LIEU et de l'INSTANT (jamais d'une suite) : deux vitres sans geste restent identiques, et un geste
   ne dérange que ce qui l'entoure.
   Unité de longueur : u = grand côté de la vitre / 2048. Pas fixe : 1/30 s. */
(function (CR) {
  'use strict';
  const PAS = 1 / 30, G = 8, F = 2, B = 4;          // mailles en u : humidité et chaleur, encombrement, buée
  const NMAX = 1 << 18, VMAX = 7000;

  /* hasard par lieu et par instant */
  function h3(a, b, c) {
    let x = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77) ^ Math.imul(c | 0, 0xC2B2AE3D);
    x = Math.imul(x ^ (x >>> 15), 0x2C1B3C6D); x = Math.imul(x ^ (x >>> 12), 0x297A2D39);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  }
  /* aiguilles : tige, branche, barbe, barbule */
  const NIV = [
    { v: 48, w: 7.5, H: 1.0, s0: 80, lam: 13, depart: 10 },
    { v: 40, w: 5.0, H: 0.66, s0: 40, lam: 7.5, depart: 7 },
    { v: 24, w: 3.3, H: 0.42, s0: 12, lam: 7, depart: 22 },
    { v: 12, w: 2.2, H: 0.27, s0: 6, lam: 1e9, depart: 1e9 }
  ];

  function creer(o) {
    o = o || {};
    const L = Math.round((o.l || 1536) / 16) * 16, H = Math.round((o.h || 2048) / 16) * 16;
    const gl = L / G, gh = H / G, fl = L / F, fh = H / F, bl = L / B, bh = H / B;
    const S = { L, H, gl, gh, fl, fh, bl, bh, G, F, B, PAS, graine: (o.graine | 0) || 1, t: 0, n: 0 };
    const P = S.p = Object.assign({ froid: 0.6, humide: 0.6, poussiere: 0.5, bord: 1, condense: 0 }, o.p || {});

    const c = S.c = new Float32Array(gl * gh);         // humidité disponible
    let c2 = new Float32Array(gl * gh);
    const q = S.q = new Float32Array(gl * gh);         // chaleur apportée (degrés au-dessus du verre)
    let q2 = new Float32Array(gl * gh);
    const part = S.part = new Float32Array(gl * gh);   // part de la maille occupée par la glace
    const masse = S.masse = new Float32Array(gl * gh); // givre déposé en épaisseur
    const amb = new Float32Array(gl * gh);             // humidité ambiante (bords et bas plus froids)
    const fonte = S.fonte = new Float32Array(gl * gh); // fonte cumulée depuis le dernier relevé (pour le rendu)
    const occ = S.occ = new Uint32Array(fl * fh);      // quelle aiguille occupe la place
    const ep = S.ep = new Uint8Array(fl * fh);         // hauteur restante à cet endroit
    const w = S.w = new Float32Array(bl * bh);         // buée (eau en fines gouttes)
    const frais = new Uint8Array(gl * gh);             // bords coupés qui peuvent repartir
    const listeFraiche = [];
    const repos = new Int32Array(gl * gh).fill(-999);  // après un départ, le voisinage attend : une repousse a de la place

    /* mémoire de toutes les aiguilles (pour les bords coupés) */
    let nb = 1;
    const nGrain = new Uint16Array(NMAX), nK = new Uint8Array(NMAX), nNiv = new Uint8Array(NMAX), nRot = new Float32Array(NMAX), nT = new Float32Array(NMAX);
    const grains = S.grains = [];
    let vives = S.vives = [];
    let sites = S.sites = [];
    /* tracés à dessiner depuis le dernier relevé : x0 y0 x1 y1 w0 w1 h0 h1 angle inclinaison age grain */
    S.traits = new Float32Array(12 * 4096); S.nt = 0;
    S.contacts = [];                                   // fontes au doigt : [x0, y0, x1, y1, rayon, quantité]
    S.chaud = false; S.boite = [gl, gh, 0, 0];         // zone encore chaude
    S.perles = [];
    S.buee = true;                                     // la buée a changé
    let nbVives = 0;

    function trait(x0, y0, x1, y1, w0, w1, h0, h1, n) {
      if (S.nt * 12 + 12 > S.traits.length) { const T = new Float32Array(S.traits.length * 2); T.set(S.traits); S.traits = T; }
      const g = grains[n.g], T = S.traits; let k = S.nt * 12; S.nt++;
      T[k++] = x0; T[k++] = y0; T[k++] = x1; T[k++] = y1; T[k++] = w0; T[k++] = w1; T[k++] = h0; T[k++] = h1;
      T[k++] = g.th + n.rot; T[k++] = g.ta + (n.lame ? 10 : 0); T[k++] = S.t; T[k] = g.r;
    }
    /* r : épaisseur propre du grain (sa lame, et sa couleur entre deux filtres) */
    /* grain : th angle sur la vitre, ps décalage des axes, ta inclinaison de l'axe optique ; six directions projetées */
    function grain(x, y, tour, sel) {
      const X = x | 0, Y = y | 0, r = (s) => h3(X * 7 + s, Y * 13 + 5, S.graine * 31 + (sel | 0));
      /* poussières : grains presque à plat, étoiles à six branches ; cadre et rayures : grains penchés, d'où les fougères aiguës */
      const ta = tour == null ? 0.75 * r(1) : 0.62 + 0.56 * r(1);
      const g = { th: tour != null ? tour : r(2) * Math.PI * 2, ta, r: r(3), plume: 0.45 + 0.75 * r(4), kap: (r(5) - 0.5) * 2, vit: 0.85 + 0.4 * r(6), dir: [], lon: [] };
      for (let k = 0; k < 6; k++) {
        const f = k * Math.PI / 3, a = Math.cos(f), b = Math.sin(f) * Math.cos(ta);
        g.dir.push(Math.atan2(b, a)); g.lon.push(0.5 + 0.5 * Math.hypot(a, b));
      }
      grains.push(g);
      return grains.length - 1;
    }
    function aiguille(x, y, ig, k, rot, niv, kap, parent, kp) {
      if (nb >= NMAX || nbVives >= VMAX) return null;
      const id = nb++; nbVives++;
      nGrain[id] = ig; nK[id] = k; nNiv[id] = niv; nRot[id] = rot; nT[id] = S.t;
      const r = h3(x * 8 | 0, y * 8 | 0, S.graine + 77);
      const n = { id, x, y, px: x, py: y, g: ig, k, rot, niv, kap, parent, kp: kp == null ? -1 : kp, s: 0, sb: 0, jeu: r, faim: 0, cote: r < 0.5 ? 1 : -1, r, pl: 0, tr: [x, y], ht: 0.75 + 0.35 * r };
      vives.push(n);
      return n;
    }
    /* ── départs : bord du cadre, poussières, rayures ── */
    function semerSites() {
      sites = S.sites = [];
      const g = S.graine;
      const ajoute = (x, y, a, genre, quand) => sites.push({ x, y, a, genre, quand, fait: false });
      const pas = 92;
      for (let i = 0; i * pas < L; i++) for (const bas of [0, 1]) {
        const x = (i + 0.15 + 0.7 * h3(i, bas, g)) * pas, r = h3(i, bas + 2, g);
        ajoute(x, bas ? H - 3 : 3, (bas ? -Math.PI / 2 : Math.PI / 2) + (h3(i, bas + 4, g) - 0.5) * 1.5, 0, (bas ? 0 : 9) + r * r * 26);
      }
      for (let i = 0; i * pas < H; i++) for (const dr of [0, 1]) {
        const y = (i + 0.15 + 0.7 * h3(i, dr + 10, g)) * pas, r = h3(i, dr + 12, g);
        ajoute(dr ? L - 3 : 3, y, (dr ? Math.PI : 0) + (h3(i, dr + 14, g) - 0.5) * 1.5, 0, 2 + r * r * 30 + 8 * (1 - y / H));
      }
      const np = Math.round(4 + P.poussiere * 22);
      for (let i = 0; i < np; i++) ajoute((0.06 + 0.88 * h3(i, 20, g)) * L, (0.06 + 0.88 * h3(i, 21, g)) * H, null, 1, 5 + h3(i, 22, g) * 70);
      /* rayures : la glace y trouve une suite de points d'accroche, d'où des lances parallèles */
      S.rayures = [];
      const nr = P.poussiere < 0.15 ? 0 : 2;
      for (let j = 0; j < nr; j++) {
        const x0 = (0.12 + 0.7 * h3(j, 30, g)) * L, y0 = (0.25 + 0.55 * h3(j, 31, g)) * H, a = h3(j, 32, g) * Math.PI, lg = 240 + 260 * h3(j, 33, g), cb = (h3(j, 34, g) - 0.5) * 0.004;
        const pts = []; let x = x0, y = y0, d = a;
        for (let s = 0; s < lg; s += 6) { pts.push(x, y); x += Math.cos(d) * 6; y += Math.sin(d) * 6; d += cb * 6; }
        S.rayures.push(pts);
        const cote = h3(j, 35, g) < 0.5 ? 1 : -1, tour = a + cote * Math.PI / 2 + (h3(j, 36, g) - 0.5) * 0.5;
        for (let k = 0; k < pts.length; k += 10) ajoute(pts[k], pts[k + 1], tour + (h3(j, 40 + k, g) - 0.5) * 0.22, 2, 8 + 30 * h3(j, 37, g) + 8 * h3(j, 80 + k, g));
      }
    }
    function libre(x, y) { return x > 2 && y > 2 && x < L - 2 && y < H - 2 && ep[(y / F | 0) * fl + (x / F | 0)] < 60; }
    function lireC(x, y) {
      let gx = x / G - 0.5, gy = y / G - 0.5; gx = gx < 0 ? 0 : gx > gl - 1.001 ? gl - 1.001 : gx; gy = gy < 0 ? 0 : gy > gh - 1.001 ? gh - 1.001 : gy;
      const i = gx | 0, j = gy | 0, a = gx - i, b = gy - j, k = j * gl + i;
      return (c[k] * (1 - a) + c[k + 1] * a) * (1 - b) + (c[k + gl] * (1 - a) + c[k + gl + 1] * a) * b;
    }
    function germer(st) {
      if (st.genre === 1) {                            // poussière : une étoile
        const ig = grain(st.x, st.y, null, 9 + S.n), g = grains[ig];
        for (let k = 0; k < 6; k++) if (g.lon[k] > 0.62 || h3(k, st.x | 0, S.graine) > 0.35) { const n = aiguille(st.x, st.y, ig, k, 0, 0, g.kap * 0.0016, -1); if (n) n.etoile = ig; }
      } else {
        const ig = grain(st.x, st.y, 0, 3), g = grains[ig];
        g.th = st.a;                                   // la branche la plus vive pointe vers l'intérieur
        if (st.genre === 2) { g.ta = 1.1; g.plume = 0.55; g.kap *= 0.3; g.vit = 1.15; }
        aiguille(st.x, st.y, ig, 0, 0, 0, g.kap * 0.0021, -1);
      }
    }

    /* ── une aiguille avance ── */
    function avance(n) {
      const N = NIV[n.niv], g = grains[n.g], cc = lireC(n.x, n.y);
      const qi = ((n.y / G) | 0) * gl + ((n.x / G) | 0), force = cc - 0.13 - q[qi] * 0.5;
      if (force <= 0.02) { if (++n.faim > 45) return false; return true; }
      n.faim = 0;
      let v = N.v * g.vit * g.lon[n.k] * Math.min(1.7, force * 1.25) * (0.55 + 0.75 * P.froid);
      if (n.niv) v *= n.ht * Math.min(1, 0.35 + n.s / 12) * (n.niv === 1 ? g.plume : 1);
      if (n.niv > 1) v /= 1 + n.s / (n.niv === 2 ? 46 : 12);      // serrée entre ses voisines, une barbe reçoit moins de vapeur
      let ds = v * PAS; if (ds > 3.4) ds = 3.4;
      const a = g.dir[n.k] + g.th + n.rot, ca = Math.cos(a), sa = Math.sin(a);
      /* la pointe se tourne un peu vers l'air le plus humide */
      const e = 14, dc = lireC(n.x - sa * e + ca * e, n.y + ca * e + sa * e) - lireC(n.x + sa * e + ca * e, n.y - ca * e + sa * e);
      n.rot += (n.kap + Math.max(-0.0045, Math.min(0.0045, dc * 0.03))) * ds;
      const x = n.x + ca * ds, y = n.y + sa * ds;
      if (x < 1 || y < 1 || x > L - 1 || y > H - 1) return false;
      /* place libre devant ? */
      for (let m = 0; m < 2; m++) {
        const d = m ? N.w * 0.9 + 2.2 : 0.01, k = ((y + sa * d) / F | 0) * fl + ((x + ca * d) / F | 0), i = occ[k];
        if (i && ep[k] > 64 && i !== n.id && i !== n.parent && !(n.s < 7 && nGrain[i] === n.g)) return false;
      }
      n.x = x; n.y = y; n.s += ds; n.sb += ds;
      const k = (y / F | 0) * fl + (x / F | 0), ht = Math.min(1, N.H * n.ht * (0.7 + 0.45 * Math.min(1, force)));
      if (!occ[k]) { part[qi] += 0.0625; c[qi] = Math.max(0, c[qi] - 0.012); }
      occ[k] = n.id; ep[k] = Math.max(ep[k], ht * 255);
      nRot[n.id] = n.rot;
      n.h = ht;
      /* tracé : la pointe est fine, le corps s'élargit derrière elle */
      if (Math.abs(x - n.px) + Math.abs(y - n.py) > (n.niv > 1 ? 2.4 : 3.4)) poser(n, x, y);
      /* branches filles, plus serrées quand l'air est humide et froid */
      if (n.s > N.depart) {
        if (n.sb > N.lam && force < 0.16) n.sb = 0;      // trop sec : la pointe file sans se ramifier
        const lam = N.lam * (0.7 + 0.35 * n.r + 0.5 * n.jeu) * (g.plume < 0.6 ? 1.3 : 1) / Math.sqrt(0.55 + 0.75 * Math.min(1.5, force));
        if (n.sb > lam) {
          n.sb = 0;
          const X = x * 4 | 0, Y = y * 4 | 0; n.jeu = h3(X, Y, 91);
          for (const s of [1, -1]) {
            const kf = (n.k + (s > 0 ? 1 : 5)) % 6;
            /* vers l'avant de la tige mère l'air est encore humide ; vers l'arrière il est déjà vidé */
            if (h3(X, Y, s * 5 + S.graine) > (n.kp < 0 || kf === n.kp ? 0.94 : n.niv > 1 ? 0.0 : 0.36)) continue;
            aiguille(x, y, n.g, kf, n.rot, n.niv + 1, n.kap * 0.6 - s * (n.niv ? 0.0009 : 0.0014), n.id, n.k);
          }
        }
      }
      return true;
    }
    function poser(n, x, y) {
      const N = NIV[n.niv], T = n.tr;
      T.push(x, y); if (T.length > 26) T.splice(0, 2);
      const m = T.length / 2, dernier = m - 1;
      if (n.kp < 0 && n.s < 10) { n.px = x; n.py = y; return; }   // un départ qui avorte aussitôt ne laisse pas de miette
      if (n.kp < 0 && !n.vu) { n.vu = 1; for (let i = 1; i < dernier; i++) trait(T[2 * i - 2], T[2 * i - 1], T[2 * i], T[2 * i + 1], NIV[n.niv].w * 0.35, NIV[n.niv].w * 0.35, n.h * 0.7, n.h * 0.7, n); }
      const larg = (s) => N.w * (1 - Math.exp(-(s + 3) / N.s0)) * (0.8 + 0.4 * n.ht);
      const L2 = n.niv > 1 ? [0, 2] : [0, 2, 5, 11];
      for (const r of L2) {
        const i = dernier - r; if (i < 1) break;
        const s1 = r * 3.6, s0 = (r + 1) * 3.6, k = 0.75 + 0.25 * Math.min(1, s0 / 40);
        trait(T[2 * i - 2], T[2 * i - 1], T[2 * i], T[2 * i + 1], larg(s0), larg(s1), n.h * k, n.h * k * (r ? 1 : 0.8), n);
      }
      /* la lame : une fine plaque de glace relie les nervures, en retrait de la pointe */
      if (n.niv < 3) {
        const i = dernier - (n.niv > 1 ? 1 : n.niv ? 4 : 8);
        if (i >= 1) {
          const l = [17, 9.5, 5.2][n.niv] * (0.75 + 0.4 * n.ht) * Math.min(1, (n.s + 6) / [90, 45, 20][n.niv]), xa = T[2 * i - 2], ya = T[2 * i - 1], xb = T[2 * i], yb = T[2 * i + 1];
          n.lame = 1; const hl = 0.115 + 0.055 * grains[n.g].r; trait(xa, ya, xb, yb, l * (0.45 + 0.75 * h3(xa * 3 | 0, ya * 3 | 0, 17)), l * (0.45 + 0.75 * h3(xb * 3 | 0, yb * 3 | 0, 18)), hl, hl, n); n.lame = 0;
        }
      }
      n.px = x; n.py = y;
    }

    /* ── champs ── */
    function diffuser(src, dst, d, bord) {
      for (let j = 0; j < gh; j++) {
        const u = j ? -gl : 0, b = j < gh - 1 ? gl : 0;
        for (let i = 0, k = j * gl; i < gl; i++, k++) {
          const a = src[k];
          dst[k] = a + d * (src[k + u] + src[k + b] + src[i ? k - 1 : k] + src[i < gl - 1 ? k + 1 : k] - 4 * a);
        }
      }
    }
    function champs() {
      /* humidité : diffusion, puis dépôt sur la glace et apport de la pièce */
      diffuser(c, c2, 0.2); diffuser(c2, c, 0.2);
      for (let k = 0; k < c.length; k++) {
        const p = part[k], v = c[k];
        if (p > 0) { const m = v * Math.min(1, p) * 0.009 * (q[k] > 0.2 ? 0 : 1); c[k] = v - m; masse[k] += m * (1 - masse[k]) * 0.55; }
        c[k] += (amb[k] - c[k]) * 0.0011;
      }
      /* la buée nourrit l'air au ras du verre et s'épuise près de la glace : d'où les marges sèches autour des fougères */
      let reste = false; const co = P.condense * 0.0011;    // pièce humide, vitre à peine froide : la buée se reforme toute seule
      for (let j = 0; j < gh; j++) for (let i = 0; i < gl; i++) {
        const k = j * gl + i, a = (2 * j) * bl + 2 * i, m = (w[a] + w[a + 1] + w[a + bl] + w[a + bl + 1]) * 0.25;
        if (co > 0 && part[k] < 0.05 && q[k] < 0.3) { const e = co * (0.92 - m); if (e > 0) { w[a] += e; w[a + 1] += e; w[a + bl] += e; w[a + bl + 1] += e; reste = true; } }
        if (m < 0.004) continue;
        reste = true;
        const cible = 0.55 + 0.75 * Math.min(1, m);
        const don = Math.max(0, cible - c[k]) * 0.10; c[k] += don;
        const perte = don * 0.14 + 0.00045 + part[k] * 0.02 + Math.max(0, q[k] - 0.6) * 0.004, f = Math.max(0, 1 - perte / Math.max(m, 0.02));
        w[a] *= f; w[a + 1] *= f; w[a + bl] *= f; w[a + bl + 1] *= f;
      }
      if (reste || S.avaitBuee) S.buee = true; S.avaitBuee = reste;
      /* chaleur */
      if (S.chaud) {
        diffuser(q, q2, 0.12);
        let max = 0, x0 = gl, y0 = gh, x1 = 0, y1 = 0;
        for (let j = 0, k = 0; j < gh; j++) for (let i = 0; i < gl; i++, k++) {
          const v = q[k] = q2[k] * 0.985; if (v < 0.02) continue;
          if (v > max) max = v;
          if (v > 0.35) { fondre(i, j, k, (v - 0.35) * 0.030); if (i < x0) x0 = i; if (j < y0) y0 = j; if (i > x1) x1 = i; if (j > y1) y1 = j; }
        }
        const b = S.boite; if (x1 >= x0) { b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1); }
        if (max < 0.03) { S.chaud = false; q.fill(0); }
      }
    }
    function rafraichir(k) { if (!frais[k]) { frais[k] = 1; listeFraiche.push(k); } }
    function fondre(i, j, k, m) {
      fonte[k] += m; masse[k] = Math.max(0, masse[k] - m * 1.2);
      if (part[k] <= 0) return;
      const d = Math.max(1, m * 255 + h3(i, j, S.n)) | 0; let eau = 0;
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
        const f = (j * 4 + b) * fl + i * 4 + a; if (!occ[f]) continue;
        const e = ep[f] - d; if (e > 0) ep[f] = e; else { ep[f] = 0; occ[f] = 0; part[k] -= 0.0625; eau++; }
      }
      if (eau) { if (part[k] < 0.01) part[k] = 0; rafraichir(k); const a = 2 * j * bl + 2 * i, e = eau * 0.05; w[a] += e; w[a + 1] += e; w[a + bl] += e; w[a + bl + 1] += e; }
    }

    /* ── repousse : un bord de glace coupé, face à une zone humide et froide, relance une pointe ── */
    function repousse() {
      let m = 0;
      for (let z = 0; z < listeFraiche.length; z++) {
        const k = listeFraiche[z], i = k % gl, j = k / gl | 0;
        if (q[k] > 0.22) { listeFraiche[m++] = k; continue; }
        if (S.n - repos[k] < 70 || h3(i, j, S.n * 3 + 1) > 0.05 * Math.max(0, c[k] - 0.2) + 0.002) { listeFraiche[m++] = k; continue; }
        let garde = false;
        for (let v = 0; v < 4; v++) {                  // la maille coupée ou l'une de ses voisines porte encore de la glace
          const X = (i + h3(i, j, S.n * 7 + v) * 3 - 1) * G, Y = (j + h3(j, i, S.n * 11 + v) * 3 - 1) * G;
          if (X < 4 || Y < 4 || X > L - 4 || Y > H - 4) continue;
          const id = occ[(Y / F | 0) * fl + (X / F | 0)]; if (!id || part[(Y / G | 0) * gl + (X / G | 0)] < 0.18) continue;
          let nx = 0, ny = 0;
          for (let d = 0; d < 8; d++) { const a = d * Math.PI / 4, co = Math.cos(a), si = Math.sin(a); if (libre(X + co * 8, Y + si * 8) && libre(X + co * 15, Y + si * 15) && libre(X + co * 24, Y + si * 24)) { nx += co; ny += si; } }
          const l = Math.hypot(nx, ny); if (l < 0.8) continue;
          nx /= l; ny /= l;
          const ig = nGrain[id], g = grains[ig], rot = nRot[id]; let mieux = 0.45, kk = -1;
          for (let d = 0; d < 6; d++) { const a = g.dir[d] + g.th + rot, s = (Math.cos(a) * nx + Math.sin(a) * ny); if (s > mieux) { mieux = s; kk = d; } }
          if (kk < 0) continue;
          const av = g.dir[kk] + g.th + rot, loin = libre(X + Math.cos(av) * 40, Y + Math.sin(av) * 40) && libre(X + Math.cos(av) * 60, Y + Math.sin(av) * 60);
          const n = aiguille(X, Y, ig, kk, rot, loin ? 0 : 1, (h3(X | 0, Y | 0, 5) - 0.5) * 0.004, id);
          if (n) { n.repousse = 1; garde = h3(i, j, S.n + 9) < 0.5; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = i + a, t = j + b; if (u >= 0 && t >= 0 && u < gl && t < gh) repos[t * gl + u] = S.n; } }
          break;
        }
        if (part[k] >= 0.45) { frais[k] = 0; continue; }
        if (garde || frais[k]++ < 40) listeFraiche[m++] = k; else frais[k] = 0;
      }
      listeFraiche.length = m;
    }

    /* ── gouttes : elles naissent dans la buée épaisse, se rejoignent, dévalent, gèlent quand la glace les atteint ── */
    function gouttes() {
      const Pn = S.perles, M = 24, ml = Math.ceil(L / M);
      if (S.avaitBuee && Pn.length < 700) {
        const mh = Math.ceil(H / M), un = 6;           // un sixième des lieux à chaque pas
        for (let z = S.n % un; z < ml * mh; z += un) {
          const i = z % ml, j = z / ml | 0, x = (i + 0.15 + 0.7 * h3(i, j, 61)) * M, y = (j + 0.15 + 0.7 * h3(i, j, 62)) * M;
          if (x >= L || y >= H) continue;
          const e = w[(y / B | 0) * bl + (x / B | 0)]; if (e < 0.62 || h3(i, j, S.n) > (e - 0.6) * 0.16) continue;
          if (occ[(y / F | 0) * fl + (x / F | 0)]) continue;
          Pn.push({ x, y, r: 1.6 + 1.2 * h3(i, j, 63), g: h3(i, j, 64), v: 0, age: 0 });
        }
      }
      if (!Pn.length) return;
      const cases = new Map(); let mort = false;
      for (let a = 0; a < Pn.length; a++) { const p = Pn[a], k = (p.y / 32 | 0) * 256 + (p.x / 32 | 0); const t = cases.get(k); if (t) t.push(a); else cases.set(k, [a]); }
      for (let a = 0; a < Pn.length; a++) {
        const p = Pn[a]; if (p.r <= 0) continue;
        p.age += PAS;
        const bx = p.x / B | 0, by = p.y / B | 0, rb = Math.ceil(p.r / B) + 1; let bu = 0;
        for (let y = -rb; y <= rb; y++) for (let x = -rb; x <= rb; x++) {
          const X = bx + x, Y = by + y; if (X < 0 || Y < 0 || X >= bl || Y >= bh) continue;
          const d = Math.hypot(x, y) * B, k = Y * bl + X; if (d < p.r + 3) { const m = w[k] * (d < p.r ? 0.35 : 0.06); w[k] -= m; bu += m; }
        }
        p.r = Math.cbrt(p.r * p.r * p.r + bu * 26);
        p.r *= 1 - 0.0006 / Math.max(1, p.r);
        const cx = p.x / 32 | 0, cy = p.y / 32 | 0;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const t = cases.get((cy + y) * 256 + cx + x); if (!t) continue;
          for (const b of t) { if (b === a) continue; const o2 = Pn[b]; if (o2.r <= 0 || o2.r > p.r || (o2.r === p.r && b < a)) continue;
            if (Math.hypot(p.x - o2.x, p.y - o2.y) < (p.r + o2.r) * 0.92) { const v1 = p.r ** 3, v2 = o2.r ** 3, s = v1 + v2; p.x = (p.x * v1 + o2.x * v2) / s; p.y = Math.max(p.y, (p.y * v1 + o2.y * v2) / s); p.r = Math.cbrt(s); o2.r = 0; mort = true; } }
        }
        const rc = 11 + 5 * p.g;
        if (p.r > rc || p.v > 0) {                     // trop lourde : elle dévale et essuie la buée
          p.v = Math.min(210, p.v + (p.r > rc * 0.72 ? 150 : -190) * PAS); if (p.v <= 0) { p.v = 0; }
          const dy = p.v * PAS, ox = p.x, oy = p.y; p.y += dy; p.x += Math.sin(p.y * 0.035 + p.g * 40) * dy * 0.22;
          if (dy > 0) {
            essuyer(ox, oy, p.x, p.y, p.r * 0.8, 1, false); S.buee = true;
            p.r = Math.cbrt(Math.max(1, p.r ** 3 - dy * 2.4));
            if (h3(p.x | 0, p.y | 0, 9) > 0.86 && Pn.length < 800) Pn.push({ x: ox + (h3(p.x | 0, p.y | 0, 8) - 0.5) * 4, y: oy - p.r, r: 1.2 + 2 * h3(p.y | 0, p.x | 0, 3), g: 0.9, v: 0, age: 0 });
          }
        }
        if (p.y > H + p.r || p.r < 0.7) { p.r = 0; mort = true; continue; }
        /* la glace l'atteint : la goutte gèle et reste en relief */
        const fx = p.x / F | 0, fy = p.y / F | 0;
        if (p.v === 0 && fy < fh && fx < fl) {
          let gel = 0; for (let d = 0; d < 8 && !gel; d++) { const X = fx + Math.round(Math.cos(d * 0.785) * p.r * 0.5), Y = fy + Math.round(Math.sin(d * 0.785) * p.r * 0.5); if (X >= 0 && Y >= 0 && X < fl && Y < fh) gel = occ[Y * fl + X]; }
          if (gel) { const n = { g: nGrain[gel], rot: nRot[gel] }; trait(p.x, p.y, p.x + 0.01, p.y, p.r * 1.05, p.r * 1.05, 0.55, 0.55, n); if (occ[fy * fl + fx] === 0) { occ[fy * fl + fx] = gel; ep[fy * fl + fx] = 140; part[(p.y / G | 0) * gl + (p.x / G | 0)] += 0.0625; } p.r = 0; mort = true; }
        }
      }
      if (mort) S.perles = Pn.filter((p) => p.r > 0);
      S.gouttesVives = true;
    }

    /* ── gestes ── */
    function essuyer(x0, y0, x1, y1, r, force, bourrelet) {
      const X0 = Math.max(0, (Math.min(x0, x1) - r - 8) / B | 0), X1 = Math.min(bl - 1, (Math.max(x0, x1) + r + 8) / B | 0), Y0 = Math.max(0, (Math.min(y0, y1) - r - 8) / B | 0), Y1 = Math.min(bh - 1, (Math.max(y0, y1) + r + 8) / B | 0);
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy + 1e-6; let pris = 0, au = 0; const bords = [];
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) {
        const px = (i + 0.5) * B - x0, py = (j + 0.5) * B - y0, tl = (px * dx + py * dy) / l2, t = Math.max(0, Math.min(1, tl)), d = Math.hypot(px - dx * t, py - dy * t), k = j * bl + i;
        if (d < r) { const m = w[k] * force * Math.min(1, (r - d) / 4); w[k] -= m; pris += m; } else if (bourrelet && d < r + 7 && tl >= 0 && tl <= 1)   // l'eau est repoussée sur les côtés, jamais derrière le doigt
          { bords.push(k); au++; }
      }
      if (au && pris > 0) { const e = Math.min(0.35, pris * 0.6 / au); for (const k of bords) w[k] = Math.min(1.6, w[k] + e); }
      S.buee = true;
    }
    /* doigt posé ou glissé de (x0, y0) à (x1, y1) pendant un pas ; r = rayon du bout du doigt */
    S.doigt = function (x0, y0, x1, y1, r, force) {
      const f = force == null ? 1 : force, m = 0.13 * f;
      S.contacts.push([x0, y0, x1, y1, r, m]);
      essuyer(x0, y0, x1, y1, r * 0.95, 0.97, true);
      const X0 = Math.max(0, (Math.min(x0, x1) - r) / F | 0), X1 = Math.min(fl - 1, (Math.max(x0, x1) + r) / F | 0), Y0 = Math.max(0, (Math.min(y0, y1) - r) / F | 0), Y1 = Math.min(fh - 1, (Math.max(y0, y1) + r) / F | 0);
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy + 1e-6;
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) {
        const k = j * fl + i; if (!occ[k]) continue;
        const px = (i + 0.5) * F - x0, py = (j + 0.5) * F - y0, t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2)), d = Math.hypot(px - dx * t, py - dy * t);
        if (d > r) continue;
        const e = ep[k] - m * 255 * Math.min(1, (1 - d / r) * 2.5), kg = (j >> 2) * gl + (i >> 2);
        if (e > 1) ep[k] = e; else { ep[k] = 0; occ[k] = 0; part[kg] = Math.max(0, part[kg] - 0.0625); rafraichir(kg); const kb = (j >> 1) * bl + (i >> 1); w[kb] = Math.min(0.55, w[kb] + 0.05); masse[kg] *= 0.86; }
      }
      chauffer(x1, y1, r * 0.8, 0.05 * f);
    };
    function chauffer(x, y, r, d) {
      const R = r * 2.2, X0 = Math.max(0, (x - R) / G | 0), X1 = Math.min(gl - 1, (x + R) / G | 0), Y0 = Math.max(0, (y - R) / G | 0), Y1 = Math.min(gh - 1, (y + R) / G | 0);
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) { const a = (i + 0.5) * G - x, b = (j + 0.5) * G - y, k = j * gl + i; q[k] = Math.min(3, q[k] + d * Math.exp(-(a * a + b * b) / (r * r))); }
      S.chaud = true;
    }
    S.chauffer = chauffer;
    /* souffle chaud et humide : réchauffe un large rond et le couvre de buée, sauf sous le doigt */
    S.souffler = function (x, y, r, force) {
      const f = force == null ? 1 : force; chauffer(x, y, r * 0.75, 0.032 * f);
      const R = r * 1.9, X0 = Math.max(0, (x - R) / B | 0), X1 = Math.min(bl - 1, (x + R) / B | 0), Y0 = Math.max(0, (y - R) / B | 0), Y1 = Math.min(bh - 1, (y + R) / B | 0);
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) {
        const a = (i + 0.5) * B - x, b = (j + 0.5) * B - y, d = Math.hypot(a, b) / r, k = j * bl + i;
        const lobe = 1 + 0.16 * Math.sin(Math.atan2(b, a) * 3 + x) + 0.1 * Math.sin(Math.atan2(b, a) * 7 + y);
        const e = 0.034 * f * Math.exp(-Math.pow(d / lobe, 4)); if (e > 1e-4) w[k] = Math.min(1.25, w[k] + e * (1.25 - w[k]));
      }
      S.buee = true;
    };
    S.semer = function (x, y) { if (libre(x, y)) germer({ x, y, genre: 1 }); };

    /* ── un pas ── */
    S.pas = function () {
      S.n++; S.t += PAS;
      const rythme = 0.35 + 1.1 * P.froid;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        if (s.fait) { if ((S.n + i) % 90 === 0 && s.genre < 2 && libre(s.x, s.y) && lireC(s.x, s.y) > 0.62) s.fait = false; continue; }
        if (S.t * rythme * P.bord < s.quand) continue;
        const k = (s.y / G | 0) * gl + (s.x / G | 0);
        if (q[k] < 0.1 && c[k] > 0.4 && libre(s.x, s.y)) germer(s);
        s.fait = true;
      }
      const v = vives; vives = S.vives = [];           // les filles nées pendant le pas s'ajoutent à la nouvelle liste
      const gardees = [];
      for (let i = 0; i < v.length; i++) { const n = v[i]; if (avance(n)) gardees.push(n); else { nbVives--; if (Math.abs(n.x - n.px) + Math.abs(n.y - n.py) > 0.4) poser(n, n.x, n.y); } }
      vives = S.vives = gardees.concat(vives);
      champs();
      if (listeFraiche.length) repousse();
      if (S.avaitBuee || S.perles.length) gouttes();
    };
    S.neuf = function (graine) {
      if (graine != null) S.graine = graine | 0;
      S.t = 0; S.n = 0; nb = 1; nbVives = 0; vives = S.vives = []; grains.length = 0; listeFraiche.length = 0; frais.fill(0); repos.fill(-999);
      occ.fill(0); ep.fill(0); q.fill(0); part.fill(0); masse.fill(0); fonte.fill(0); w.fill(0); S.nt = 0; S.contacts.length = 0; S.chaud = false; S.perles = []; S.buee = true; S.avaitBuee = false; S.boite = [gl, gh, 0, 0];
      S.humidifier(); for (let k = 0; k < c.length; k++) c[k] = amb[k] * 1.05;
      semerSites(); S.version = (S.version || 0) + 1;
    };
    /* le froid vient par le bas et par les bords ; l'air tiède de la pièce lèche le haut et le milieu */
    S.humidifier = function () {
      for (let j = 0; j < gh; j++) for (let i = 0; i < gl; i++) {
        const x = (i + 0.5) / gl, y = (j + 0.5) / gh, b = Math.min(x * L, (1 - x) * L, (1 - y) * H, y * H * 1.4) / 420;
        amb[j * gl + i] = P.humide * (0.86 + 0.62 * Math.exp(-b * 1.1) + 0.30 * y);
      }
    };
    /* carte carrée de la pièce (plaque de verre) : épaisseur, orientation, âge, tirés du calcul */
    S.carte = function (n) {
      const e = new Uint8Array(n * n), or = new Uint8Array(n * n), age = new Uint8Array(n * n), c0 = Math.min(fl, fh), ox = (fl - c0) >> 1, oy = (fh - c0) >> 1;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const X = ox + (i * c0 / n | 0), Y = oy + (j * c0 / n | 0), k = j * n + i; let id = 0, m = 0;
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const f = Math.min(fh - 1, Y + b) * fl + Math.min(fl - 1, X + a); if (occ[f] && ep[f] > m) { m = ep[f]; id = occ[f]; } }
        if (id) { const g = grains[nGrain[id]], t = (g.th + nRot[id]) / Math.PI; e[k] = m; or[k] = (t - Math.floor(t)) * 255; age[k] = Math.min(255, nT[id] / Math.max(1, S.t) * 255); }
      }
      return { ep: e, or, age };
    };
    /* la glace née après l'instant t, à la maille de l'encombrement (essais, comparaison des jumelles) */
    S.nee = function (t) { const d = new Uint8Array(fl * fh); for (let k = 0; k < d.length; k++) d[k] = occ[k] && nT[occ[k]] > t ? 1 : 0; return { l: fl, h: fh, d }; };
    S.couverture = function () { let s = 0; for (let k = 0; k < part.length; k++) s += part[k] > 0.12 ? 1 : 0; return s / part.length; };
    S.nbAiguilles = () => nb;
    S.neuf();
    return S;
  }
  CR.vitreSim = { creer, PAS };
})(window.CR);

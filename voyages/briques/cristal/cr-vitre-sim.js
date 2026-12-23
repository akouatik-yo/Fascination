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
  /* fabrique sans dépendance : son texte est aussi recopié dans un travailleur (CR.vitreAvance) */
  function vitreNoyau() {
  const PAS = 1 / 30, G = 8, F = 2, B = 4;          // mailles en u : humidité et chaleur, encombrement, buée
  const NMAX = 1 << 18, VMAX = 7000;

  /* hasard par lieu et par instant */
  function h3(a, b, c) {
    let x = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77) ^ Math.imul(c | 0, 0xC2B2AE3D);
    x = Math.imul(x ^ (x >>> 15), 0x2C1B3C6D); x = Math.imul(x ^ (x >>> 12), 0x297A2D39);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  }
  /* aiguilles : tige, branche, barbe (les barbules sont dessinées sur la barbe, voir cr-vitre-rendu.js) ; 3 : goutte gelée */
  const NIV = [
    { v: 48, w: 7.2, H: 1.0, s0: 62, lam: 10.5, depart: 9, lame: 20, sl: 95 },
    { v: 40, w: 4.4, H: 0.64, s0: 34, lam: 5.4, depart: 5, lame: 11.5, sl: 44 },
    { v: 31, w: 2.5, H: 0.40, s0: 10, lam: 1e9, depart: 1e9, lame: 6.6, sl: 20 }
  ];
  /* bruit doux le long d'une aiguille : ses inégalités, et de loin en loin une rupture */
  function inegal(id, s) {
    const x = s / 15, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), v = h3(id, i, 51) * (1 - u) + h3(id, i + 1, 51) * u;
    return v < 0.14 ? 0.32 : 0.62 + 0.62 * v;
  }

  /* ── petit codeur (binaire adaptatif, à intervalles) : un état de vitre tient en quelques centaines de Ko ── */
  function Codeur() {
    const o = []; let bas = 0, etendue = 0xFFFFFFFF, cache = 0, n = 1;
    const sortir = () => { if (bas < 0xFF000000 || bas > 0xFFFFFFFF) { const r = bas > 0xFFFFFFFF ? 1 : 0; let c = cache; do { o.push((c + r) & 255); c = 255; } while (--n); cache = (bas >>> 24) & 255; } n++; bas = ((bas & 0x00FFFFFF) * 256) % 4294967296; };
    const fini = () => { for (let i = 0; i < 5; i++) sortir(); return Uint8Array.from(o); };
    return { octet(p, b, v) { let m = 1; for (let i = 7; i >= 0; i--) { const k = b + m, bit = (v >> i) & 1, lim = (etendue >>> 11) * p[k]; if (!bit) { etendue = lim; p[k] += (2048 - p[k]) >> 5; } else { bas += lim; etendue = (etendue - lim) >>> 0; p[k] -= p[k] >> 5; } while (etendue < 16777216) { etendue = (etendue * 256) >>> 0; sortir(); } m = m * 2 + bit; } }, fini };
  }
  function Decodeur(d) {
    let i = 1, code = 0, etendue = 0xFFFFFFFF; for (let k = 0; k < 4; k++) code = ((code * 256) + (d[i++] || 0)) >>> 0;
    return { octet(p, b) { let m = 1; for (let j = 0; j < 8; j++) { const k = b + m, lim = (etendue >>> 11) * p[k]; let bit; if (code < lim) { etendue = lim; p[k] += (2048 - p[k]) >> 5; bit = 0; } else { code = (code - lim) >>> 0; etendue = (etendue - lim) >>> 0; p[k] -= p[k] >> 5; bit = 1; } while (etendue < 16777216) { etendue = (etendue * 256) >>> 0; code = ((code * 256) + (d[i++] || 0)) >>> 0; } m = m * 2 + bit; } return m & 255; } };
  }
  /* colonnes d'entiers (16 bits signés) : { nom: [valeurs] } ↔ octets */
  function serrer(cols) {
    const C = Codeur(), tete = {};
    for (const nom in cols) { const v = cols[nom], p = new Uint16Array(512).fill(1024); tete[nom] = v.length; for (let i = 0; i < v.length; i++) { const x = v[i] | 0, z = ((x << 1) ^ (x >> 31)) & 65535; C.octet(p, 0, z >> 8); C.octet(p, 256, z & 255); } }
    return { tete, octets: C.fini() };
  }
  function desserrer(s) {
    const D = Decodeur(s.octets), o = {};
    for (const nom in s.tete) { const n = s.tete[nom], v = new Int32Array(n), p = new Uint16Array(512).fill(1024); for (let i = 0; i < n; i++) { const z = (D.octet(p, 0) << 8) | D.octet(p, 256); v[i] = (z >>> 1) ^ -(z & 1); } o[nom] = v; }
    return o;
  }
  const creux = (t) => { const o = []; let z = 0; for (let i = 0; i < t.length; i++) { if (!t[i]) { if (++z === 30000) { o.push(z, 0); z = 0; } } else { o.push(z, t[i]); z = 0; } } if (z) o.push(z, 0); return o; };
  const plein = (o, t) => { let i = 0; for (let k = 0; k < o.length; k += 2) { i += o[k]; if (o[k + 1] && i < t.length) t[i++] = o[k + 1]; } return t; };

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
    const clair = S.clair = new Float32Array(gl * gh); // verre fraîchement essuyé : on voit au travers, net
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
    const tab = (T) => new T(NMAX);
    const M = S.M = { g: tab(Uint16Array), k: tab(Uint8Array), niv: tab(Uint8Array), rot: tab(Float32Array), t: tab(Float32Array), x0: tab(Float32Array), y0: tab(Float32Array), x1: tab(Float32Array), y1: tab(Float32Array), s: tab(Float32Array), h: tab(Float32Array), ht: tab(Float32Array), g0: tab(Uint32Array) };
    const nGrain = M.g, nK = M.k, nNiv = M.niv, nRot = M.rot, nT = M.t;
    /* chemin des tiges et des branches : suite de points (x, y, longueur parcourue, aiguille) */
    let pasBord = 0;
    let ns = 0, C1 = { p: new Float32Array(4 * 16384), id: new Uint32Array(16384), av: new Uint32Array(16384) };
    /* ce que la chaleur a pris : quantité depuis le dernier dégagement complet, et instant de ce dégagement (quarts de seconde) */
    const pris = S.pris = new Uint8Array(fl * fh), degage = S.degage = new Uint16Array(fl * fh);
    const quart = () => Math.min(65535, S.t * 4 + 1) | 0;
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

    /* sorte : 0 nervure, 1 lame, 2 dent (barbe), 3 perle */
    function trait(x0, y0, x1, y1, w0, w1, h0, h1, id, sorte) {
      if (S.nt * 12 + 12 > S.traits.length) { const T = new Float32Array(S.traits.length * 2); T.set(S.traits); S.traits = T; }
      const g = grains[nGrain[id]], T = S.traits; let k = S.nt * 12; S.nt++;
      T[k++] = x0; T[k++] = y0; T[k++] = x1; T[k++] = y1; T[k++] = w0; T[k++] = w1; T[k++] = h0; T[k++] = h1;
      T[k++] = g.th + nRot[id]; T[k++] = g.ta + sorte * 10; T[k++] = nT[id]; T[k] = g.r;
    }
    /* r : épaisseur propre du grain (sa lame, et sa couleur entre deux filtres) */
    /* grain : th angle sur la vitre, ps décalage des axes, ta inclinaison de l'axe optique ; six directions projetées */
    function grain(x, y, tour, sel) {
      const X = x | 0, Y = y | 0, r = (s) => h3(X * 7 + s, Y * 13 + 5, S.graine * 31 + (sel | 0));
      /* poussières : grains presque à plat, étoiles à six branches ; cadre et rayures : grains penchés, d'où les fougères aiguës */
      const ta = tour == null ? 0.75 * r(1) : 0.62 + 0.56 * r(1);
      const g = { th: tour != null ? tour : r(2) * Math.PI * 2, ta, r: r(3), plume: 0.45 + 0.75 * r(4), kap: (r(5) - 0.5) * 2, vit: 0.85 + 0.4 * r(6), dir: [], lon: [] };
      axes(g); grains.push(g);
      return grains.length - 1;
    }
    function axes(g) { for (let k = 0; k < 6; k++) { const f = k * Math.PI / 3, a = Math.cos(f), b = Math.sin(f) * Math.cos(g.ta); g.dir.push(Math.atan2(b, a)); g.lon.push(0.5 + 0.5 * Math.hypot(a, b)); } }
    function aiguille(x, y, ig, k, rot, niv, kap, parent, kp, fin) {
      if (nb >= NMAX || nbVives >= VMAX) return null;
      const id = nb++; nbVives++;
      const r = h3(x * 8 | 0, y * 8 | 0, S.graine + 77), r2 = h3(y * 8 | 0, x * 8 | 0, S.graine + 78);
      nGrain[id] = ig; nK[id] = k; nNiv[id] = niv; nRot[id] = rot; nT[id] = S.t; M.x0[id] = M.x1[id] = x; M.y0[id] = M.y1[id] = y; M.s[id] = 0; M.h[id] = 0;
      M.g0[id] = r * 4294967295;                        // germe de ses inégalités : son lieu, jamais son numéro
      const n = { id, x, y, px: x, py: y, g: ig, k, rot, niv, kap, parent, kp: kp == null ? -1 : kp, s: 0, sb: 0, jeu: r, faim: 0, r, h: 0, ht: niv ? 0.58 + 0.58 * r : 0.8 + 0.3 * r, fin: fin ? 0.76 : 1,
        max: niv === 1 && r2 < 0.12 ? 18 + 260 * r2 * 8 : niv === 2 ? 16 + 80 * r2 : 1e9 };
      M.ht[id] = n.ht * n.fin;
      vives.push(n);
      return n;
    }
    /* un point du chemin d'une tige ou d'une branche */
    function noter(n) {
      if (ns >= C1.id.length) { const p = new Float32Array(C1.p.length * 2), i = new Uint32Array(C1.id.length * 2), v = new Uint32Array(C1.id.length * 2); p.set(C1.p); i.set(C1.id); v.set(C1.av); C1 = { p, id: i, av: v }; }
      const k = ns * 4; C1.p[k] = n.x; C1.p[k + 1] = n.y; C1.p[k + 2] = n.s; C1.av[ns] = n.ch && n.ch.length ? n.ch[n.ch.length - 1] : ns; C1.id[ns++] = n.id;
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
        for (let k = 0; k < 6; k++) if (g.lon[k] > 0.62 || h3(k, st.x | 0, S.graine) > 0.35) aiguille(st.x, st.y, ig, k, 0, 0, g.kap * 0.0016, -1);
      } else {
        const ig = grain(st.x, st.y, 0, 3), g = grains[ig];
        g.th = st.a;                                   // la branche la plus vive pointe vers l'intérieur
        if (st.genre === 2) { g.ta = 1.1; g.plume = 0.55; g.kap *= 0.3; g.vit = 1.15; g.dir = []; g.lon = []; axes(g); }
        aiguille(st.x, st.y, ig, 0, 0, 0, g.kap * 0.0021, -1);
      }
    }

    /* ── une aiguille avance ── */
    function avance(n) {
      if (n.s > n.max) return false;
      const N = NIV[n.niv], g = grains[n.g], cc = lireC(n.x, n.y);
      const qi = ((n.y / G) | 0) * gl + ((n.x / G) | 0), force = cc - 0.13 - q[qi] * 0.5;
      if (force <= 0.02) { if (++n.faim > 45) return false; return true; }
      n.faim = 0;
      let v = N.v * g.vit * g.lon[n.k] * Math.min(1.7, force * 1.25) * (0.55 + 0.75 * P.froid);
      if (n.niv) v *= n.ht * Math.min(1, 0.35 + n.s / 12) * (n.niv === 1 ? g.plume : 1);
      if (n.niv > 1) v /= 1 + n.s / 60;      // serrée entre ses voisines, une barbe reçoit moins de vapeur
      let ds = v * PAS; if (ds > 3.4) ds = 3.4;
      const a = g.dir[n.k] + g.th + n.rot, ca = Math.cos(a), sa = Math.sin(a);
      /* la pointe se tourne un peu vers l'air le plus humide */
      if (n.niv < 2) { const e = 14, dc = lireC(n.x - sa * e + ca * e, n.y + ca * e + sa * e) - lireC(n.x + sa * e + ca * e, n.y - ca * e + sa * e);
      n.rot += (n.kap + Math.max(-0.0045, Math.min(0.0045, dc * 0.03))) * ds; }
      const x = n.x + ca * ds, y = n.y + sa * ds;
      if (x < 1 || y < 1 || x > L - 1 || y > H - 1) return false;
      /* place libre devant ? */
      for (let m = 0; m < 2; m++) {
        const d = m ? N.w * 0.9 + 2.2 : 0.01, k = ((y + sa * d) / F | 0) * fl + ((x + ca * d) / F | 0), i = occ[k];
        if (i && ep[k] > 64 && i !== n.id && i !== n.parent && !(n.s < 7 && nGrain[i] === n.g)) return false;
      }
      n.x = x; n.y = y; n.s += ds; n.sb += ds;
      const k = (y / F | 0) * fl + (x / F | 0), ht = Math.min(1, N.H * (0.45 + 0.6 * n.ht) * n.fin * (0.7 + 0.45 * Math.min(1, force)));
      if (!occ[k]) { part[qi] += 0.0625; c[qi] = Math.max(0, c[qi] - 0.012); }
      occ[k] = n.id; ep[k] = Math.max(ep[k], ht * 255); pris[k] = 0;
      nRot[n.id] = n.rot; M.x1[n.id] = x; M.y1[n.id] = y; M.s[n.id] = n.s; M.h[n.id] = ht;
      n.h = ht;
      /* tracé : la pointe est fine, le corps s'élargit derrière elle */
      if (Math.abs(x - n.px) + Math.abs(y - n.py) > (n.niv > 1 ? 4.2 : 3.4)) poser(n, x, y);
      /* branches filles, plus serrées quand l'air est humide et froid */
      if (n.s > N.depart) {
        if (n.sb > N.lam && force < 0.16) n.sb = 0;      // trop sec : la pointe file sans se ramifier
        const lam = N.lam * n.fin * (0.52 + 0.25 * n.r + 1.0 * n.jeu * n.jeu) * (g.plume < 0.6 ? 1.3 : 1) / Math.sqrt(0.55 + 0.75 * Math.min(1.5, force));
        if (n.sb > lam) {
          n.sb = 0;
          const X = x * 4 | 0, Y = y * 4 | 0; n.jeu = h3(X, Y, 91);
          for (const s of [1, -1]) {
            const kf = (n.k + (s > 0 ? 1 : 5)) % 6;
            /* vers l'avant de la tige mère l'air est encore humide ; vers l'arrière il est déjà vidé */
            if (h3(X, Y, s * 5 + S.graine) > (n.niv === 0 ? 0.95 : n.kp < 0 || kf === n.kp ? 0.95 : 0.16)) continue;
            aiguille(x, y, n.g, kf, n.rot + (h3(X, Y, s * 7 + 300) - 0.5) * (n.niv ? 0.20 : 0.10), n.niv + 1, n.niv ? 0 : n.kap * 0.6 - s * 0.0014 + (h3(X, Y, s * 7 + 301) - 0.5) * 0.0011, n.id, n.k, n.fin < 1);
          }
        }
      }
      return true;
    }
    /* formes d'une aiguille à la distance d de sa pointe : nervure et lame s'effilent toutes deux en pointe */
    const larg = (N, id, s, d) => N.w * (1 - Math.exp(-(d + 1.2) / N.s0)) * (0.62 + 0.42 * M.ht[id]) * inegal(M.g0[id], s);
    const largLame = (N, id, d) => N.lame * (0.55 + 0.5 * M.ht[id]) * Math.min(1, d / N.sl);
    const epLame = (id) => (0.105 + 0.06 * grains[nGrain[id]].r) * (M.ht[id] < 0.8 ? 0.9 : 1);
    function dent(id) {                                 // barbe : une dent oblique, de sa base à sa pointe
      const N = NIV[2], x0 = M.x0[id], y0 = M.y0[id], x1 = M.x1[id], y1 = M.y1[id], h = M.h[id], b = (0.6 + 0.5 * M.ht[id]) * Math.min(1, M.s[id] / 14);
      trait(x0, y0, x1, y1, N.lame * b, 0.2, epLame(id), epLame(id) * 0.8, id, 2);
      trait(x0, y0, x1, y1, N.w * b, 0.5, h, h * 0.45, id, 0);
    }
    function morceau(id, x0, y0, s0, x1, y1, s1, d0, d1) {
      const N = NIV[nNiv[id]], h = M.h[id], k = 0.72 + 0.28 * Math.min(1, d0 / 40);
      trait(x0, y0, x1, y1, larg(N, id, s0, d0), larg(N, id, s1, d1), h * k, h * k * (d1 > 1 ? 1 : 0.75), id, 0);
    }
    function lame(id, x0, y0, x1, y1, d0, d1) {    // (la dernière valeur porte la longueur parcourue : les barbules s'y calent)
      const N = NIV[nNiv[id]], e = epLame(id); if (d0 > 2) trait(x0, y0, x1, y1, largLame(N, id, d0), largLame(N, id, d1), e, M.s[id] - d0, id, 1); }
    function poser(n, x, y) {
      const id = n.id;
      if (n.niv > 1) { if (n.s > 3) dent(id); n.px = x; n.py = y; return; }
      if (n.debut == null) { n.debut = ns; const a = n.x, b = n.y, c2 = n.s; n.x = M.x0[id]; n.y = M.y0[id]; n.s = 0; noter(n); n.x = a; n.y = b; n.s = c2; n.ch = [ns - 1]; }
      noter(n); n.ch.push(ns - 1); if (n.ch.length > 34) n.ch.shift();
      n.px = x; n.py = y;
      if (n.kp < 0 && n.s < 10) return;                 // un départ qui avorte aussitôt ne laisse pas de miette
      const c = n.ch, der = c.length - 1, p = C1.p, un = (r, avecLame) => { const i = der - r; if (i < 1) return; const a = c[i - 1] * 4, b = c[i] * 4, d0 = n.s - p[a + 2], d1 = n.s - p[b + 2]; morceau(id, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], d0, d1); if (avecLame) lame(id, p[a], p[a + 1], p[b], p[b + 1], d0, d1); };
      if (n.kp < 0 && !n.vu) { n.vu = 1; for (let r = der - 1; r > 0; r--) un(r, true); }
      un(0); un(1, true); un(3); un(4, true); un(8); un(11, true); un(17); un(24); if (!n.niv) un(29, true);
    }
    /* tout le givre encore là, redessiné d'après la mémoire (nouvelle toile, zoom, état rouvert) : par tranches [de, à[ */
    S.memoire = () => ns + nb;
    S.redire = function (de, a, boite) {
      const hors = (x, y, m) => boite && (x < boite[0] - m || y < boite[1] - m || x > boite[2] + m || y > boite[3] + m);
      for (let i = Math.max(1, de); i < Math.min(a, ns); i++) {
        const id = C1.id[i], av = C1.av[i]; if (av === i) continue;
        const p = C1.p, u = av * 4, v = i * 4, L2 = M.s[id];
        if (hors(p[v], p[v + 1], 30)) continue;
        const d0 = Math.max(0, L2 - p[u + 2]), d1 = Math.max(0, L2 - p[v + 2]);
        morceau(id, p[u], p[u + 1], p[u + 2], p[v], p[v + 1], p[v + 2], d0, d1); lame(id, p[u], p[u + 1], p[v], p[v + 1], d0, d1);
      }
      for (let id = Math.max(1, de - ns); id < Math.min(a - ns, nb); id++) {
        if (nNiv[id] < 2 || hors(M.x0[id], M.y0[id], 80)) continue;
        if (nNiv[id] === 2) { if (M.s[id] > 3) dent(id); } else trait(M.x0[id], M.y0[id], M.x0[id] + 0.01, M.y0[id], M.s[id], M.s[id], M.h[id], M.h[id], id, 3);
      }
    };
    /* goutte ou bourrelet d'eau pris par le gel : une perle de glace, orientée comme le grain voisin */
    function geler(p, voisin) {
      if (nb >= NMAX) return;
      const id = nb++; nGrain[id] = nGrain[voisin]; nK[id] = 0; nNiv[id] = 3; nRot[id] = nRot[voisin]; nT[id] = S.t; M.x0[id] = M.x1[id] = p.x; M.y0[id] = M.y1[id] = p.y; M.s[id] = p.r * 1.08; M.h[id] = p.bord ? 0.62 : 0.55; M.ht[id] = 1; M.g0[id] = 1;
      trait(p.x, p.y, p.x + 0.01, p.y, M.s[id], M.s[id], M.h[id], M.h[id], id, 3);
      const fx = p.x / F | 0, fy = p.y / F | 0;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const X = fx + a, Y = fy + b; if (X < fl && Y < fh && !occ[Y * fl + X]) { occ[Y * fl + X] = id; ep[Y * fl + X] = 140; pris[Y * fl + X] = 0; part[(Y >> 2) * gl + (X >> 2)] += 0.0625; } }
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
        c[k] += (amb[k] - c[k]) * 0.0011; if (clair[k] > 0) clair[k] = clair[k] < 0.004 ? 0 : clair[k] * (0.9988 - 0.006 * Math.min(1, p));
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
    function perdre(f, d) { const v = pris[f] + d; if (v >= 255 || (ep[f] === 0 && v > 150)) { pris[f] = 0; degage[f] = quart(); } else pris[f] = v; }
    function fondre(i, j, k, m) {
      fonte[k] += m; masse[k] = Math.max(0, masse[k] - m * 1.2);
      const d = Math.max(1, m * 255 + h3(i, j, S.n)) | 0; let eau = 0;
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
        const f = (j * 4 + b) * fl + i * 4 + a;
        if (occ[f]) { const e = ep[f] - d; if (e > 0) ep[f] = e; else { ep[f] = 0; occ[f] = 0; part[k] -= 0.0625; eau++; } }
        perdre(f, d);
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
          const n = aiguille(X, Y, ig, kk, rot, loin ? 0 : 1, (h3(X | 0, Y | 0, 5) - 0.5) * 0.004, id, null, true);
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
      if (S.avaitBuee && Pn.length < 900) {
        const mh = Math.ceil(H / M), un = 6;           // un sixième des lieux à chaque pas
        for (let z = S.n % un; z < ml * mh; z += un) {
          const i = z % ml, j = z / ml | 0, x = (i + 0.15 + 0.7 * h3(i, j, 61)) * M, y = (j + 0.15 + 0.7 * h3(i, j, 62)) * M;
          if (x >= L || y >= H) continue;
          const e = w[(y / B | 0) * bl + (x / B | 0)]; if (e < 0.62 || h3(i, j, 65) < 0.3 || h3(i, j, S.n) > (e - 0.6) * 0.10) continue;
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
        p.r = Math.cbrt(p.r * p.r * p.r + bu * (6 + 52 * p.g * p.g));
        p.r *= 1 - 0.0006 / Math.max(1, p.r);
        const cx = p.x / 32 | 0, cy = p.y / 32 | 0;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const t = cases.get((cy + y) * 256 + cx + x); if (!t) continue;
          for (const b of t) { if (b === a) continue; const o2 = Pn[b]; if (o2.r <= 0 || o2.r > p.r || (o2.r === p.r && b < a)) continue;
            if (Math.hypot(p.x - o2.x, p.y - o2.y) < (p.r + o2.r) * (p.bord && o2.bord ? 0.80 : 0.92)) { const v1 = p.r ** 3, v2 = o2.r ** 3, s = v1 + v2; p.x = (p.x * v1 + o2.x * v2) / s; p.y = Math.max(p.y, (p.y * v1 + o2.y * v2) / s); p.r = Math.cbrt(s); o2.r = 0; mort = true; } }
        }
        const rc = 11 + 5 * p.g;
        if (p.r > rc || p.v > 0) {                     // trop lourde : elle dévale et essuie la buée
          p.v = Math.min(210, p.v + (p.r > rc * 0.72 ? 150 : -190) * PAS); if (p.v <= 0) { p.v = 0; }
          const dy = p.v * PAS, ox = p.x, oy = p.y; p.y += dy; p.x += Math.sin(p.y * 0.035 + p.g * 40) * dy * 0.22;
          if (dy > 0) {
            essuyer(ox, oy, p.x, p.y, p.r * 0.8, 1, false); S.buee = true;
            p.r = Math.cbrt(Math.max(1, p.r ** 3 - dy * 2.4));
            if (h3(p.x | 0, p.y | 0, 9) > 0.86 && Pn.length < 1000) Pn.push({ x: ox + (h3(p.x | 0, p.y | 0, 8) - 0.5) * 4, y: oy - p.r, r: 1.2 + 2 * h3(p.y | 0, p.x | 0, 3), g: 0.9, v: 0, age: 0 });
          }
        }
        if (p.y > H + p.r || p.r < 0.7) { p.r = 0; mort = true; continue; }
        /* la glace l'atteint : la goutte gèle et reste en relief */
        const fx = p.x / F | 0, fy = p.y / F | 0;
        if (p.v === 0 && fy < fh && fx < fl && q[(p.y / G | 0) * gl + (p.x / G | 0)] < 0.14 && !(p.bord && p.age < 4 + 3 * p.g)) {
          const R = p.bord ? p.r + 4 : p.r * 0.5; let gel = 0;
          for (let d = 0; d < 8 && !gel; d++) { const X = fx + Math.round(Math.cos(d * 0.785) * R / (p.bord ? F : 1)), Y = fy + Math.round(Math.sin(d * 0.785) * R / (p.bord ? F : 1)); if (X >= 0 && Y >= 0 && X < fl && Y < fh) gel = occ[Y * fl + X]; }
          if (gel) { geler(p, gel); p.r = 0; mort = true; }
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
    function perleBord(x, y, r) {
      if (x < 3 || y < 3 || x > L - 3 || y > H - 3 || S.perles.length > 1400) return;
      const a = h3(x * 4 | 0, y * 4 | 0, 71), b = h3(y * 4 | 0, x * 4 | 0, 72);
      if (b > 0.86) return;                            // l'eau repoussée se rassemble en gouttes inégales, avec des manques
      S.perles.push({ x: x + (a - 0.5) * 2.4, y: y + (b - 0.43) * 2.6, r: r * (0.42 + 0.95 * a * a + 0.3 * b), g: b, v: 0, age: 0, bord: 1 });
    }
    function couronne(x, y, r, e, ux, uy) { const n = Math.round(6.283 * r / 3.5); for (let i = 0; i < n; i++) if (Math.cos(i / n * 6.283) * ux + Math.sin(i / n * 6.283) * uy >= 0) perleBord(x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r, e); }
    /* doigt posé ou glissé de (x0, y0) à (x1, y1) pendant un pas ; r = rayon du bout du doigt ; force : part de glace fondue par
       pas ; bout : 1 au premier contact, 2 au lever (l'eau repoussée ferme le tracé) */
    S.doigt = function (x0, y0, x1, y1, r, force, bout) {
      const m = 0.13 * (force == null ? 1 : force);
      S.contacts.push([x0, y0, x1, y1, r, m]);
      essuyer(x0, y0, x1, y1, r * 0.97, 1, false);
      const X0 = Math.max(0, (Math.min(x0, x1) - r) / F | 0), X1 = Math.min(fl - 1, (Math.max(x0, x1) + r) / F | 0), Y0 = Math.max(0, (Math.min(y0, y1) - r) / F | 0), Y1 = Math.min(fh - 1, (Math.max(y0, y1) + r) / F | 0);
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy + 1e-6, dist = (px, py) => { const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)); return Math.hypot(px - x0 - dx * t, py - y0 - dy * t); };
      for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) {
        const k = j * fl + i, d = dist((i + 0.5) * F, (j + 0.5) * F); if (d > r) continue;
        const a = m * 255 * Math.min(1, (1 - d / r) * 7), kg = (j >> 2) * gl + (i >> 2);
        if (occ[k]) { const e = ep[k] - a; if (e > 1) ep[k] = e; else { ep[k] = 0; occ[k] = 0; part[kg] = Math.max(0, part[kg] - 0.0625); rafraichir(kg); S.eau = Math.min(1, (S.eau || 0) + 0.02); } }
        perdre(k, a); masse[kg] *= 0.965; clair[kg] = Math.min(1, clair[kg] + 0.05);
      }
      /* l'eau que le doigt pousse : elle disparaît devant lui et reste en liseré de chaque côté */
      for (const p of S.perles) if (p.r > 0 && dist(p.x, p.y) < r + 1) { S.eau = Math.min(1, (S.eau || 0) + 0.01); p.r = 0; }
      const eau = 1.7 + 1.1 * Math.min(1, S.eau || 0), l = Math.sqrt(l2), R = r + 2.2; S.eau = (S.eau || 0) * 0.97;
      if (bout === 1) { couronne(x0, y0, R, eau, 0, 0); S.sens = [0, 0]; }
      if (l > 0.2) { const ux = dx / l, uy = dy / l; S.sens = [ux, uy]; pasBord += l; for (; pasBord > 3.5; pasBord -= 3.5) { const a = l - (pasBord - 3.5); for (const c of [1, -1]) perleBord(x0 + ux * a - uy * R * c, y0 + uy * a + ux * R * c, eau); } }
      if (bout === 2) couronne(x1, y1, R, eau, ...(S.sens || [0, 0]));
      if (bout) for (const p of S.perles) if (p.bord && p.age === 0 && dist(p.x, p.y) < r) p.r = 0;
      chauffer(x1, y1, r * 0.8, 0.035);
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
    /* une buée inégale sur toute la vitre */
    S.embuer = function (q) { for (let j = 0; j < bh; j++) for (let i = 0; i < bl; i++) { const x = i / bl, y = j / bh, b = Math.sin(x * 9 + S.graine) * Math.sin(y * 7 + x * 3); w[j * bl + i] = q * Math.max(0, Math.min(1.1, 0.55 + 0.45 * b + 0.3 * y)); } S.buee = true; S.avaitBuee = true; };
    S.semer = function (x, y) { if (libre(x, y)) germer({ x, y, genre: 1 }); };

    /* ── copie exacte (jumelles, enquête) ── */
    const COPIES = { c, q, part, masse, clair, amb, fonte, occ, ep, w, frais, repos, pris, degage };
    S.copier = function () {
      const o = { L, H, graine: S.graine, t: S.t, n: S.n, p: Object.assign({}, P), a: {}, m: {}, nb, ns, nbVives, pasBord, eau: S.eau, chaud: S.chaud, buee: S.avaitBuee };
      for (const k in COPIES) o.a[k] = COPIES[k].slice(); o.a.c = c.slice(); o.a.q = q.slice();
      for (const k in M) o.m[k] = M[k].slice(0, nb);
      o.ch = { p: C1.p.slice(0, ns * 4), id: C1.id.slice(0, ns), av: C1.av.slice(0, ns) };
      o.grains = grains.slice(); o.fraiche = listeFraiche.slice(); o.sites = sites.map((x) => Object.assign({}, x)); o.vives = vives.map((n) => Object.assign({}, n, { ch: n.ch && n.ch.slice() })); o.perles = S.perles.map((x) => Object.assign({}, x));
      return o;
    };
    S.coller = function (o) {
      if (o.L !== L || o.H !== H) throw new Error('vitres de tailles différentes');
      S.graine = o.graine; S.t = o.t; S.n = o.n; Object.assign(P, o.p); nb = o.nb; ns = o.ns; nbVives = o.nbVives; pasBord = o.pasBord; S.eau = o.eau; S.chaud = o.chaud; S.avaitBuee = o.buee;
      for (const k in COPIES) COPIES[k].set(o.a[k]); fonte.fill(0);
      for (const k in M) { M[k].fill(0); M[k].set(o.m[k]); }
      let t = C1.id.length; while (t < ns + 64) t *= 2; C1 = { p: new Float32Array(t * 4), id: new Uint32Array(t), av: new Uint32Array(t) }; C1.p.set(o.ch.p); C1.id.set(o.ch.id); C1.av.set(o.ch.av);
      grains.length = 0; for (const g of o.grains) grains.push(g); listeFraiche.length = 0; for (const k of o.fraiche) listeFraiche.push(k);
      sites = S.sites = o.sites.map((x) => Object.assign({}, x)); vives = S.vives = o.vives.map((n) => Object.assign({}, n, { ch: n.ch && n.ch.slice() })); S.perles = o.perles.map((x) => Object.assign({}, x));
      S.nt = 0; S.contacts.length = 0; S.boite = [gl, gh, 0, 0]; S.buee = true; S.version++;
    };

    /* ── instantané compact : les aiguilles et ce que la chaleur leur a pris (pas d'image, pas de rejeu) ── */
    const htDe = (niv, id) => { const r = M.g0[id] / 4294967295; return niv ? 0.58 + 0.58 * r : 0.8 + 0.3 * r; };
    const parti = (x, y, t) => { const k = Math.min(fh - 1, y / F | 0) * fl + Math.min(fl - 1, x / F | 0); return degage[k] > t * 4 + 1; };
    S.figer = function () {
      const A = { gr: [], k: [], x: [], y: [], dx: [], dy: [], rot: [], t: [], h: [], ht: [], s: [], np: [], px: [], py: [], gth: [], gta: [], ga: [], gb: [], gc: [], gd: [] };
      const suite = new Map(), num = new Map(); let gx = 0, gy = 0, gg = 0, gt = 0;
      for (let i = 0; i < ns; i++) { const id = C1.id[i]; let l = suite.get(id); if (!l) suite.set(id, (l = [])); l.push(i); }
      for (let id = 1; id < nb; id++) {
        const niv = nNiv[id], t = nT[id]; let l = suite.get(id); const p = C1.p;
        if (niv < 2) { if (!l || l.length < 2) continue; if (l.every((i) => parti(p[i * 4], p[i * 4 + 1], t))) continue; } else if (niv === 2 ? (M.s[id] <= 3 || (parti((M.x0[id] + M.x1[id]) / 2, (M.y0[id] + M.y1[id]) / 2, t) && parti(M.x0[id], M.y0[id], t))) : parti(M.x0[id], M.y0[id], t)) continue;
        num.set(id, num.size + 1);
        const x = M.x0[id] * 16 | 0, y = M.y0[id] * 16 | 0, tt = t * 8 | 0;
        A.gr.push(nGrain[id] - gg); gg = nGrain[id]; A.k.push(nK[id] + niv * 6); A.x.push(x - gx); A.y.push(y - gy); gx = x; gy = y; A.t.push(tt - gt); gt = tt; A.h.push(M.h[id] * 48); if (niv !== 2) A.rot.push(nRot[id] * 2000); if (niv === 3) A.s.push(M.s[id] * 8); else A.ht.push(M.ht[id] < htDe(niv, id) * 0.9 ? 1 : 0);
        if (niv === 2) { A.dx.push((M.x1[id] - M.x0[id]) * 8); A.dy.push((M.y1[id] - M.y0[id]) * 8); }
        if (niv < 2) { A.np.push(l.length - 1); let ax = x / 16, ay = y / 16, ux = 0, uy = 0; for (let j = 1; j < l.length; j++) { const u = l[j] * 4, dx = Math.round((p[u] - ax) * 8), dy = Math.round((p[u + 1] - ay) * 8); A.px.push(dx - ux); A.py.push(dy - uy); ux = dx; uy = dy; ax += dx / 8; ay += dy / 8; } }
      }
      for (const g of grains) { A.gth.push(Math.atan2(Math.sin(g.th), Math.cos(g.th)) * 10000); A.gta.push(g.ta * 160); A.ga.push(g.r * 255); A.gb.push(g.plume * 200); A.gc.push(g.kap * 120); A.gd.push(g.vit * 200); }
      const V = { vi: [], vk: [], vp: [], vm: [], vf: [] }; let av = 0; for (const n of vives) { const i = num.get(n.id); if (!i) continue; V.vi.push(i - av); av = i; V.vk.push(n.kap * 4e6 | 0); V.vp.push(n.kp); V.vm.push(Math.min(30000, n.max)); V.vf.push(n.fin < 1 ? 1 : 0); }
      const demi = (t, f) => { const o2 = new Int32Array(bl * bh); for (let j = 0; j < bh; j++) for (let i = 0; i < bl; i++) { const a = (2 * j) * fl + 2 * i; o2[j * bl + i] = f(t[a], t[a + 1], t[a + fl], t[a + fl + 1]); } return creux(o2); };
      const delta = (t, m) => { const o2 = []; let a = 0; for (let i = 0; i < t.length; i++) { const v2 = t[i] * m | 0; o2.push(v2 - a); a = v2; } return o2; };
      Object.assign(A, V, { pris: demi(pris, Math.max), deg: demi(degage, (a, b, c2, d) => Math.max(a, b, c2, d) >> 1), w: creux(Int32Array.from(w, (x) => x * 100 | 0)), c: delta(c, 60), masse: delta(masse, 32) });
      const s2 = serrer(A); let b = ''; const q2 = s2.octets; for (let i = 0; i < q2.length; i += 0x8000) b += String.fromCharCode.apply(null, q2.subarray(i, i + 0x8000));
      return { L, H, graine: S.graine, t: +S.t.toFixed(3), n: S.n, p: Object.assign({}, P), tete: s2.tete, donnees: btoa(b), perles: S.perles.slice(0, 900).map((g) => [Math.round(g.x * 4), Math.round(g.y * 4), Math.round(g.r * 20), Math.round(g.g * 100), g.bord ? 1 : 0]) };
    };
    S.reprendre = function (e) {
      if (e.L !== L || e.H !== H) return false;
      const b = atob(e.donnees), oc = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) oc[i] = b.charCodeAt(i);
      const A = desserrer({ tete: e.tete, octets: oc });
      Object.assign(P, e.p); S.neuf(e.graine); S.t = e.t; S.n = e.n;
      for (let i = 0; i < A.gth.length; i++) { const g = { th: A.gth[i] / 10000, ta: A.gta[i] / 160, r: A.ga[i] / 255, plume: A.gb[i] / 200, kap: A.gc[i] / 120, vit: A.gd[i] / 200, dir: [], lon: [] }; axes(g); grains.push(g); }
      let gx = 0, gy = 0, gg = 0, gt = 0, id2 = 0, ip = 0, ic = 0, ir = 0, is = 0, ih = 0; const faits = [];
      let tp = C1.id.length; while (tp < A.px.length + A.gr.length + 64) tp *= 2; C1 = { p: new Float32Array(tp * 4), id: new Uint32Array(tp), av: new Uint32Array(tp) };
      for (let i = 0; i < A.gr.length; i++) {
        const id = nb++; gg += A.gr[i]; gx += A.x[i]; gy += A.y[i]; gt += A.t[i]; const niv = A.k[i] / 6 | 0, x = gx / 16 + 0.03, y = gy / 16 + 0.03;
        nGrain[id] = gg; nK[id] = A.k[i] % 6; nNiv[id] = niv; nT[id] = gt / 8; M.h[id] = (A.h[i] + 0.5) / 48; if (niv !== 2) nRot[id] = A.rot[ir++] / 2000; M.x0[id] = M.x1[id] = x; M.y0[id] = M.y1[id] = y; M.g0[id] = h3(x * 8 | 0, y * 8 | 0, S.graine + 77) * 4294967295;
        if (niv === 3) { M.s[id] = A.s[is++] / 8; M.ht[id] = 1; } else M.ht[id] = htDe(niv, id) * (A.ht[ih++] ? 0.76 : 1);
        if (niv === 2) { M.x1[id] = x + A.dx[id2] / 8; M.y1[id] = y + A.dy[id2++] / 8; M.s[id] = Math.hypot(M.x1[id] - x, M.y1[id] - y); nRot[id] = Math.atan2(M.y1[id] - y, M.x1[id] - x) - grains[gg].dir[nK[id]] - grains[gg].th; tamponner(id, x, y, M.x1[id], M.y1[id]); }
        else if (niv === 3) tamponner(id, x, y, x + F, y + F);
        else { let ax = gx / 16, ay = gy / 16, s = 0, ux = 0, uy = 0; const n = { x: ax, y: ay, s: 0, id, ch: [] }; noter(n); n.ch.push(ns - 1); for (let j = 0; j < A.np[ip]; j++, ic++) { ux += A.px[ic]; uy += A.py[ic]; const bx = ax + ux / 8, by = ay + uy / 8; s += Math.hypot(bx - ax, by - ay); tamponner(id, ax, ay, bx, by); ax = bx; ay = by; n.x = ax; n.y = ay; n.s = s; noter(n); n.ch[0] = ns - 1; n.ch.push(ns - 1); if (n.ch.length > 2) n.ch.shift(); } ip++; M.s[id] = s; M.x1[id] = ax; M.y1[id] = ay; faits[id] = n.ch[n.ch.length - 1]; }
      }
      const pr = plein(A.pris, new Int32Array(bl * bh)), dg = plein(A.deg, new Int32Array(bl * bh));
      for (let j = 0; j < fh; j++) for (let i = 0; i < fl; i++) { const k = j * fl + i, m = (j >> 1) * bl + (i >> 1); pris[k] = pr[m]; degage[k] = (dg[m] & 65535) * 2; if (occ[k]) { if (degage[k] > nT[occ[k]] * 4 + 1) { occ[k] = 0; ep[k] = 0; } else { ep[k] = Math.max(0, ep[k] - pris[k]); if (!ep[k]) occ[k] = 0; } } if (occ[k]) part[(j >> 2) * gl + (i >> 2)] += 0.0625; }
      const wi = plein(A.w, new Int32Array(bl * bh)); for (let i = 0; i < w.length; i++) w[i] = wi[i] / 100;
      let a = 0; for (let i = 0; i < c.length; i++) c[i] = ((a += A.c[i]) + 0.5) / 60; a = 0; for (let i = 0; i < c.length; i++) masse[i] = ((a += A.masse[i]) + 0.5) / 32;
      S.avaitBuee = true; for (const s of sites) if (s.quand < S.t * (0.35 + 1.1 * P.froid)) s.fait = true;
      let vi = 0; for (let i = 0; i < A.vi.length; i++) { vi += A.vi[i]; const id = vi, niv = nNiv[id]; if (niv > 2 || !id || id >= nb) continue; nbVives++; const h0 = h3(M.x0[id] * 8 | 0, M.y0[id] * 8 | 0, S.graine + 77);
        vives.push({ id, x: M.x1[id], y: M.y1[id], px: M.x1[id], py: M.y1[id], g: nGrain[id], k: nK[id], rot: nRot[id], niv, kap: A.vk[i] / 4e6, parent: 0, kp: A.vp[i], s: M.s[id], sb: 0, jeu: h0, faim: 0, r: h0, h: M.h[id], ht: niv ? 0.58 + 0.58 * h0 : 0.8 + 0.3 * h0, fin: A.vf[i] ? 0.76 : 1, max: A.vm[i], debut: 0, vu: 1, ch: faits[id] ? [faits[id]] : [] }); }
      S.perles = (e.perles || []).map((g) => ({ x: g[0] / 4, y: g[1] / 4, r: g[2] / 20, g: g[3] / 100, v: 0, age: 9, bord: g[4] }));
      S.nt = 0; S.version++; return true;
    };
    function tamponner(id, x0, y0, x1, y1) { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l / 1.6)), h = M.h[id] * 255; for (let i = 0; i <= n; i++) { const X = (x0 + (x1 - x0) * i / n) / F | 0, Y = (y0 + (y1 - y0) * i / n) / F | 0; if (X < 0 || Y < 0 || X >= fl || Y >= fh) continue; const k = Y * fl + X; if (!occ[k] || ep[k] < h) { occ[k] = id; ep[k] = h; } } }
    /* mémoire bornée : après des heures de fontes et de repousses, on oublie les aiguilles disparues */
    S.tasser = () => { if (nb < 170000 && ns < 700000) return false; const nt = S.nt, e = S.figer(); const T = S.traits.slice(0, nt * 12), v = S.version; S.reprendre(e); S.traits.set(T); S.nt = nt; S.version = v; return true; };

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
      occ.fill(0); ep.fill(0); pris.fill(0); degage.fill(0); ns = 0; pasBord = 0; S.eau = 0; nT.fill(0); q.fill(0); part.fill(0); masse.fill(0); clair.fill(0); fonte.fill(0); w.fill(0); S.nt = 0; S.contacts.length = 0; S.chaud = false; S.perles = []; S.buee = true; S.avaitBuee = false; S.boite = [gl, gh, 0, 0];
      S.humidifier(); for (let k = 0; k < c.length; k++) c[k] = amb[k] * 1.05;
      semerSites(); S.version = (S.version || 0) + 1;
    };
    /* le froid vient par le bas et par les bords ; l'air tiède de la pièce lèche le haut et le milieu */
    S.humidifier = function () {
      for (let j = 0; j < gh; j++) for (let i = 0; i < gl; i++) {
        const x = (i + 0.5) / gl, y = (j + 0.5) / gh, b = Math.min(x * L, (1 - x) * L, (1 - y) * H, y * H * 1.4) / 420;
        amb[j * gl + i] = P.humide * (0.94 + 0.62 * Math.exp(-b * 1.1) + 0.30 * y);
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
  return { creer, PAS, serrer, desserrer };
  }
  CR.vitreSim = vitreNoyau();
  /* avance rapide d'une vitre neuve, hors du fil principal : { l, h, graine, p, buee, secondes } → { copie, traits: [Float32Array] } (null sans travailleur).
     Les tracés sont rendus par paquets, dans l'ordre et aux mêmes coupures que si la page avait fait le calcul : la vitre est la même. */
  function auLoin(d) {   // ne tourne que dans le travailleur, où V est le noyau
    const S = V.creer({ l: d.l, h: d.h, graine: d.graine, p: d.p }), traits = [], relever = () => { if (S.nt) traits.push(S.traits.slice(0, S.nt * 12)); S.nt = 0; };
    if (d.buee) S.embuer(d.buee);
    const n = Math.round(d.secondes / S.PAS); for (let i = 0; i < n; i++) { S.pas(); if (S.nt > 60000) relever(); } relever();
    const copie = S.copier(), T = traits.map((t) => t.buffer); for (const o of [copie.a, copie.m, copie.ch]) for (const k in o) T.push(o[k].buffer);
    return [{ copie, traits }, T];
  }
  const fabrique = 'function () { const V = (' + vitreNoyau.toString() + ')(); return ' + auLoin.toString() + '; }';
  CR.vitreAvance = (d) => CR.noyau.travail(fabrique, d);
})(window.CR);
